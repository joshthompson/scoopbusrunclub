/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as adminLogs from "../adminLogs.js";
import type * as auth from "../auth.js";
import type * as calendar from "../calendar.js";
import type * as courses from "../courses.js";
import type * as crons from "../crons.js";
import type * as customNotifications from "../customNotifications.js";
import type * as customRacers from "../customRacers.js";
import type * as guests from "../guests.js";
import type * as helpHaga from "../helpHaga.js";
import type * as http from "../http.js";
import type * as largestClubs from "../largestClubs.js";
import type * as live from "../live.js";
import type * as liveElevation from "../liveElevation.js";
import type * as manualResults from "../manualResults.js";
import type * as mcp_data from "../mcp/data.js";
import type * as mcp_protocol from "../mcp/protocol.js";
import type * as mcp_tools from "../mcp/tools.js";
import type * as notificationSchedule from "../notificationSchedule.js";
import type * as notificationTriggers from "../notificationTriggers.js";
import type * as notifications from "../notifications.js";
import type * as notificationsSend from "../notificationsSend.js";
import type * as parkrun from "../parkrun.js";
import type * as profanity from "../profanity.js";
import type * as pumpkins from "../pumpkins.js";
import type * as queries from "../queries.js";
import type * as races from "../races.js";
import type * as runScores from "../runScores.js";
import type * as scoopies from "../scoopies.js";
import type * as snapshots from "../snapshots.js";
import type * as weather from "../weather.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  adminLogs: typeof adminLogs;
  auth: typeof auth;
  calendar: typeof calendar;
  courses: typeof courses;
  crons: typeof crons;
  customNotifications: typeof customNotifications;
  customRacers: typeof customRacers;
  guests: typeof guests;
  helpHaga: typeof helpHaga;
  http: typeof http;
  largestClubs: typeof largestClubs;
  live: typeof live;
  liveElevation: typeof liveElevation;
  manualResults: typeof manualResults;
  "mcp/data": typeof mcp_data;
  "mcp/protocol": typeof mcp_protocol;
  "mcp/tools": typeof mcp_tools;
  notificationSchedule: typeof notificationSchedule;
  notificationTriggers: typeof notificationTriggers;
  notifications: typeof notifications;
  notificationsSend: typeof notificationsSend;
  parkrun: typeof parkrun;
  profanity: typeof profanity;
  pumpkins: typeof pumpkins;
  queries: typeof queries;
  races: typeof races;
  runScores: typeof runScores;
  scoopies: typeof scoopies;
  snapshots: typeof snapshots;
  weather: typeof weather;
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
