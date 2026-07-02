export type SearxResult = {
  url: string;
  title?: string;
  content?: string;
  score?: number;
};

export type SearxResponse = {
  query: string;
  results: SearxResult[];
};