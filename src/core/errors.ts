export type VaultMapErrorCode = "VAULT_NOT_FOUND" | "VAULT_NOT_DIR" | "BAD_THRESHOLD";

export class VaultMapError extends Error {
  readonly code: VaultMapErrorCode;
  constructor(code: VaultMapErrorCode, message: string) {
    super(message);
    this.name = "VaultMapError";
    this.code = code;
  }
}
