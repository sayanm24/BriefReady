// Final brief downloads, shared by the final page and the brief page.
/** Set by "Print / Save as PDF" on the brief page: open the print window once the final page shows. */
export const PRINT_ON_OPEN_KEY = 'briefready.printFinal';

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
