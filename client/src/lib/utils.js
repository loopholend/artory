import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/**
 * Append a chat message unless an entry with the same persisted _id already exists.
 */
export function appendUniqueMessage(list = [], incoming) {
  if (!incoming) return list;
  if (incoming._id && list.some((item) => item?._id && String(item._id) === String(incoming._id))) {
    return list;
  }
  return [...list, incoming];
}
