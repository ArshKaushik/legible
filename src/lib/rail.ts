/**
 * Cookie holding the sidebar's collapsed state. The root layout reads it so
 * the first paint is already the right width; localStorage would flash the
 * full sidebar on every load. Kept out of `rail.tsx` because a server
 * component importing a constant from a "use client" file gets a client
 * reference, not the string.
 */
export const RAIL_COOKIE = "legible-rail";
