export interface StackFrame {
  filename: string;
  function?: string;
  lineno: number;
  colno: number;
  in_app: boolean;
}

const FRAME_PREFIX = /^\s*at\s+/;
const NAMED_LOCATION = /^(.*?)\s+\((.+)\)$/;
const POSITION = /^(.+):(\d+):(\d+)$/;

const cleanFunctionName = (name: string): string | undefined => {
  const cleaned = name
    .replace(/^async\s+/, '')
    .replace(/^new\s+/, '')
    .trim();
  if (cleaned === '') {
    return undefined;
  }
  return cleaned;
};

const toFilename = (location: string): string => {
  if (location.startsWith('file://')) {
    return decodeURIComponent(location.slice('file://'.length));
  }
  return location;
};

export const parseNodeStackLine = (line: string): StackFrame | undefined => {
  if (!FRAME_PREFIX.test(line)) {
    return undefined;
  }

  const body = line.replace(FRAME_PREFIX, '').trim();
  let functionName: string | undefined;
  let location = body;

  const named = NAMED_LOCATION.exec(body);
  if (named) {
    functionName = cleanFunctionName(named[1]);
    location = named[2];
  }

  const position = POSITION.exec(location);
  if (!position) {
    return undefined;
  }

  const filename = toFilename(position[1]);
  const frame: StackFrame = {
    filename,
    lineno: Number(position[2]),
    colno: Number(position[3]),
    in_app: !filename.startsWith('node:') && !filename.includes('node_modules'),
  };
  if (functionName) {
    frame.function = functionName;
  }
  return frame;
};
