// Visual rows per line, summed: which row a line starts on, which line holds a row. A chunked
// running-sum list, so adding or removing lines does not rebuild it (11 ms per Enter at 500 000 lines).
export { SumList as RowIndex } from '../text/sumlist.ts';
