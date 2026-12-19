import { afterEach, describe, expect, it, vi } from "vitest"
import { resetJwksCacheForTests, verifyFirebaseIdToken } from "./firebaseJwt"

function toBase64Url(data: string | Uint8Array): string {
  const buf = typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data)
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "")
}

function unsignedEmulatorToken(uid: string, aud = "demo-uw-planner"): string {
  const header = toBase64Url(JSON.stringify({ alg: "none", typ: "JWT" }))
  const payload = toBase64Url(
    JSON.stringify({ aud, sub: uid, exp: Math.floor(Date.now() / 1000) + 3600 })
  )
  return `${header}.${payload}.`
}

async function signedRs256Token(
  kid: string,
  projectId: string,
  uid: string,
): Promise<{ token: string; publicJwk: Record<string, unknown> }> {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )
  const publicJwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid }
  const header = toBase64Url(JSON.stringify({ alg: "RS256", kid }))
  const payload = toBase64Url(
    JSON.stringify({
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      sub: uid,
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  )
  const signingInput = new TextEncoder().encode(`${header}.${payload}`)
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, signingInput))
  return { token: `${header}.${payload}.${toBase64Url(sig)}`, publicJwk }
}

afterEach(() => {
  resetJwksCacheForTests()
  vi.restoreAllMocks()
})

describe("verifyFirebaseIdToken", () => {
  it("accepts unsigned emulator tokens in non-production when emulator host is set", async () => {
    const token = unsignedEmulatorToken("uid-123")
    await expect(
      verifyFirebaseIdToken(token, "demo-uw-planner", "127.0.0.1:9099", "development")
    ).resolves.toEqual({ ok: true, uid: "uid-123" })
  })

  it("rejects unsigned emulator tokens in production even if emulatorHost is set", async () => {
    const token = unsignedEmulatorToken("uid-forged")
    await expect(
      verifyFirebaseIdToken(token, "uw-course-planner-b2e70", "127.0.0.1:9099", "production")
    ).resolves.toEqual({ ok: false })
  })

  it("refetches JWKS once on an unknown kid (key rotation) before rejecting", async () => {
    const key1 = await signedRs256Token("kid-old", "my-proj", "user-a")
    const key2 = await signedRs256Token("kid-new", "my-proj", "user-b")

    let calls = 0
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1
        const keys = calls === 1 ? [key1.publicJwk] : [key1.publicJwk, key2.publicJwk]
        return new Response(JSON.stringify({ keys }), {
          status: 200,
          headers: { "cache-control": "public, max-age=3600" },
        })
      }),
    )

    // First call caches kid-old only
    await expect(verifyFirebaseIdToken(key1.token, "my-proj", undefined, "production")).resolves.toEqual({
      ok: true,
      uid: "user-a",
    })
    expect(calls).toBe(1)

    // Rotated kid-new triggers one refetch and succeeds
    await expect(verifyFirebaseIdToken(key2.token, "my-proj", undefined, "production")).resolves.toEqual({
      ok: true,
      uid: "user-b",
    })
    expect(calls).toBe(2)

    // Unknown kid immediately afterwards is throttled (no 3rd fetch within 1 min)
    const key3 = await signedRs256Token("kid-unknown", "my-proj", "user-c")
    await expect(verifyFirebaseIdToken(key3.token, "my-proj", undefined, "production")).resolves.toEqual({
      ok: false,
    })
    expect(calls).toBe(2)
  })
})
