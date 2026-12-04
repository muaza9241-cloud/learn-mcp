declare global {
  interface Env {
    BETTER_AUTH_SECRET: string;
  }

  namespace Cloudflare {
    interface Env {
      BETTER_AUTH_SECRET: string;
    }
  }
}

export {};
