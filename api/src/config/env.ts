import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL es obligatoria')
    .refine(
      (value) => value.startsWith('postgresql://'),
      'DATABASE_URL debe empezar con postgresql://',
    ),
  PORT: z.coerce.number().int().positive().default(3000),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET es obligatoria'),
  JWT_EXPIRES_IN: z.string().min(1).default('8h'),
  CORS_ORIGINS: z.string().min(1).default('http://localhost:3001'),
});

export type Env = z.infer<typeof envSchema>;

export function parseOrigins(value: string): string[] {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuración de entorno inválida: ${details}`);
  }

  return parsed.data;
}
