const encodeChar = encodeURIComponent;

/*
 * encodeURI keeps "#" and "?" as is, so a file name
 * with one of them turns into a fragment or a query
 */
export const encodePath = (path) => encodeURI(path).replace(/[#?]/g, encodeChar);
