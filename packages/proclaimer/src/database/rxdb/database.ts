import { getRxStorageDexie } from "rxdb/plugins/storage-dexie";
import {
  addRxPlugin,
  createRxDatabase,
  type RxCollection,
  type RxJsonSchema,
} from "rxdb/plugins/core";
import { RxDBDevModePlugin } from "rxdb/plugins/dev-mode";
import { wrappedValidateAjvStorage } from "rxdb/plugins/validate-ajv";
import { RxDBMigrationSchemaPlugin } from "rxdb/plugins/migration-schema";
import {
  publisherSchemaLiteral,
  type PublisherLocal,
} from "../../feature/publisher-local/schemas/publisher-local.js";
import { ministryTimeSchemaLiteral, type MinistryTimeLocal } from "./collections/ministry-time.js";
import { settingsSchemaLiteral, type SettingsLocal } from "./collections/settings.js";
import { returnVisitSchemaLiteral, type ReturnVisitLocal } from "./collections/return-visit.js";
import { watchtowerSchemaLiteral, type WatchtowerLocal } from "./collections/watchtower.js";

export interface ProclaimerRxCollections {
  publisher: RxCollection<PublisherLocal>;
  ministry_time: RxCollection<MinistryTimeLocal>;
  settings: RxCollection<SettingsLocal>;
  return_visit: RxCollection<ReturnVisitLocal>;
  watchtower: RxCollection<WatchtowerLocal>;
}

addRxPlugin(RxDBMigrationSchemaPlugin);
if (import.meta.env.DEV) addRxPlugin(RxDBDevModePlugin);

const storage = getRxStorageDexie({
  onCreate: (dexieDb) => {
    // The dexie storage creates instances with autoOpen: false, so once the
    // underlying connection closes (tab freeze, versionchange, etc.) every
    // query fails with "Database has been closed" until reload. Reopen the
    // connection on the next tick so the database self-heals.
    dexieDb.on("close", () => {
      setTimeout(() => void dexieDb.open().catch(() => {}), 0);
    });
  },
});

export const rxdb = await createRxDatabase<ProclaimerRxCollections>({
  name: "mydatabase",
  storage: wrappedValidateAjvStorage({ storage }),
});

await rxdb.addCollections({
  publisher: {
    schema: publisherSchemaLiteral as RxJsonSchema<PublisherLocal>,
    migrationStrategies: {
      1: (oldDoc) => {
        const wrap = (value: unknown) =>
          typeof value === "string"
            ? value
              ? { value, version: oldDoc.version }
              : undefined
            : value;
        return {
          ...oldDoc,
          birth_date: wrap(oldDoc.birth_date),
          baptism_date: wrap(oldDoc.baptism_date),
        };
      },
    },
  },
  ministry_time: {
    schema: ministryTimeSchemaLiteral as RxJsonSchema<MinistryTimeLocal>,
    migrationStrategies: {
      1: (oldDoc) => ({
        ...oldDoc,
        ministry_type: oldDoc.ministry_type ?? "door_to_door",
      }),
    },
  },
  settings: {
    schema: settingsSchemaLiteral as RxJsonSchema<SettingsLocal>,
  },
  return_visit: {
    schema: returnVisitSchemaLiteral as RxJsonSchema<ReturnVisitLocal>,
    migrationStrategies: {
      1: (oldDoc) => ({
        ...oldDoc,
        first_name: oldDoc.first_name ?? "",
        last_name: oldDoc.last_name ?? "",
        phone_number: oldDoc.phone_number ?? "",
        notes: oldDoc.notes ?? "",
      }),
    },
  },
  watchtower: {
    schema: watchtowerSchemaLiteral as RxJsonSchema<WatchtowerLocal>,
  },
});

if (import.meta.hot) {
  import.meta.hot.dispose(async () => {
    try {
      await rxdb.close();
    } catch {
      // Ignore cleanup errors during HMR disposal.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  });
}
