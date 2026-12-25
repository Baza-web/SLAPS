/** One way to write a date everywhere: 3 Jan 2027. The day comes first and the month is a word,
 *  so nobody reads 1/3 as the wrong month. */
export const fmtDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The same with the time: 3 Jan 2027, 14:30. */
export const fmtDateTime = (d: Date) => `${fmtDate(d)}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
