export interface AgnosticismFinding {
  file: string;
  line: number;
  rule: string;
  match: string;
}

export interface AgnosticismScanResult {
  filesScanned: number;
  findings: AgnosticismFinding[];
}

export function scanContent(
  filePath: string,
  content: string,
): AgnosticismFinding[];

export function scanRepository(
  rootDir?: string,
  targets?: string[],
): AgnosticismScanResult;
