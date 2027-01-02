/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as cards from "../cards.js";
import type * as delivery from "../delivery.js";
import type * as home from "../home.js";
import type * as http from "../http.js";
import type * as letter from "../letter.js";
import type * as letterPage from "../letterPage.js";
import type * as me from "../me.js";
import type * as moderation from "../moderation.js";
import type * as pages from "../pages.js";
import type * as safety from "../safety.js";
import type * as signPage from "../signPage.js";
import type * as signing from "../signing.js";
import type * as wordFilter from "../wordFilter.js";
import type * as users from "../users.js";
import type * as web from "../web.js";
import type * as webPush from "../webPush.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  cards: typeof cards;
  delivery: typeof delivery;
  home: typeof home;
  http: typeof http;
  letter: typeof letter;
  letterPage: typeof letterPage;
  me: typeof me;
  moderation: typeof moderation;
  pages: typeof pages;
  safety: typeof safety;
  signPage: typeof signPage;
  signing: typeof signing;
  wordFilter: typeof wordFilter;
  users: typeof users;
  web: typeof web;
  webPush: typeof webPush;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
