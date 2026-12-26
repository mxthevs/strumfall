// Loaded only when asked for, to show whether an open page still gets files of its own version
export const later = import.meta.env.VITE_VERSION ?? "one";
