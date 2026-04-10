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
export declare function verifyWorldIdProof(proof: WorldIdProof, appId: string, action: string, signal?: string): Promise<VerificationResult>;
/**
 * Check if a World ID proof structure is minimally well-formed
 * before sending to the API. Catches obvious client-side errors.
 */
export declare function isProofWellFormed(proof: unknown): proof is WorldIdProof;
//# sourceMappingURL=world-id.d.ts.map