import argon2 from '@node-rs/argon2';

export async function hashPassword(plain: string): Promise<string> {
  // 2 = Argon2id
  return argon2.hash(plain, {
    algorithm: 2,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}
