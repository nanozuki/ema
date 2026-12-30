import type { Voter } from '$lib/domain/entity';
import type { ExodusUser } from '$lib/server/exodus';
import type { Service } from '$lib/server/service';
import 'unplugin-icons/types/svelte';

// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
declare global {
  namespace App {
    interface Error {
      title: string;
      message: string;
      stack?: string;
    }
    interface Locals {
      service: Service;
      /** The origin of exodus.ing, which holds the accounts. */
      exodusUrl: string;
      /** The exodus.ing user the request is signed in as, or null. */
      getUser: () => Promise<ExodusUser | null>;
      /** The voter the signed-in user is; undefined when signed out or not yet invited. */
      getVoter: () => Promise<Voter | undefined>;
    }
    // interface PageData {}
    interface Platform {
      env: {
        EMA_DB: D1Database;
      };
    }
  }
}

export {};
