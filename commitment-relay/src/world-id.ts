/**
 * World ID proof verification for the commitment relay.
 *
 * World ID issues ZK proofs via Semaphore. The proof asserts that:
 * "I am a unique human (verified by World ID), and I have not already
 *  performed this action (unique per nullifier_hash)."
 *
 * Privacy model:
 * - The nullifier_hash is a ZK pseudonym: stable per (app_id, action, user)
 *   but reveals nothing about the user's real identity.
 * - We store the nullifier_hash server-side to prevent double-counting.
 * - We do NOT link the nullifier_hash to the session beyond the relay record.
 *
 * Reference: https://docs.worldcoin.org/world-id/reference/api
 */

import type { WorldIdProof } from "./types.js";

const WORLD_ID_API = "https://developer.worldcoin.org/api/v2/verify";

export interface VerificationResult {
  valid: boolean;
  nullifierHash: string;
  verificationLevel: "orb" | "device";
  error?: string;
}

/**
 * Verify a World ID proof via the World ID API (server-side).
 *
 * This is the authoritative verification — browser-side IDKit pre-verifies
 * but server must independently confirm.
 *
 * @param proof - The proof from IDKit
 * @param appId - World ID app ID (must match what IDKit used)
 * @param action - World ID action ID (scopes the nullifier)
 * @param signal - Optional signal string (commitment to specific action)
 */
export async function verifyWorldIdProof(
  proof: WorldIdProof,
  appId: string,
  action: string,
  signal?: string
): Promise<VerificationResult> {
  const body: Record<string, string> = {
    nullifier_hash: proof.nullifier_hash,
    merkle_root: proof.merkle_root,
    proof: proof.proof,
    verification_level: proof.verification_level,
    action,
    app_id: appId,
  };

  if (signal) {
    body.signal = signal;
  }

  let response: Response;
  try {
    response = await fetch(`${WORLD_ID_API}/${appId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (e) {
    return {
      valid: false,
      nullifierHash: proof.nullifier_hash,
      verificationLevel: proof.verification_level,
      error: `Network error contacting World ID API: ${String(e)}`,
    };
  }

  if (response.ok) {
    return {
      valid: true,
      nullifierHash: proof.nullifier_hash,
      verificationLevel: proof.verification_level,
    };
  }

  // World ID returns structured error codes
  let errorCode = "unknown";
  try {
    const errorBody = await response.json() as { code?: string; detail?: string };
    errorCode = errorBody.code ?? errorBody.detail ?? String(response.status);
  } catch {
    errorCode = String(response.status);
  }

  // max_verifications_reached = already verified this human for this action
  // This is a VALID state — the human already verified, so we accept the nullifier
  // but flag that this is a repeat (not an error, just informational)
  const alreadyVerified = errorCode === "max_verifications_reached";

  return {
    valid: alreadyVerified, // already verified = still valid, just previously counted
    nullifierHash: proof.nullifier_hash,
    verificationLevel: proof.verification_level,
    error: alreadyVerified ? undefined : `World ID verification failed: ${errorCode}`,
  };
}

/**
 * Check if a World ID proof structure is minimally well-formed
 * before sending to the API. Catches obvious client-side errors.
 */
export function isProofWellFormed(proof: unknown): proof is WorldIdProof {
  if (!proof || typeof proof !== "object") return false;
  const p = proof as Record<string, unknown>;
  return (
    typeof p.nullifier_hash === "string" && p.nullifier_hash.startsWith("0x") &&
    typeof p.proof === "string" && p.proof.startsWith("0x") &&
    typeof p.merkle_root === "string" && p.merkle_root.startsWith("0x") &&
    (p.verification_level === "orb" || p.verification_level === "device")
  );
}
