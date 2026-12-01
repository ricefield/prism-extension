// Where Prism looks. Everything else is never read.
export const NEWS = ['nytimes.com', 'washingtonpost.com', 'wsj.com', 'foxnews.com', 'cnn.com', 'nbcnews.com', 'abcnews.go.com', 'cbsnews.com', 'npr.org', 'bbc.com', 'bbc.co.uk', 'theguardian.com', 'nypost.com', 'dailywire.com', 'huffpost.com', 'politico.com', 'thehill.com', 'axios.com', 'theatlantic.com', 'vox.com', 'slate.com', 'reason.com', 'nationalreview.com', 'thefederalist.com', 'dailysignal.com', 'commondreams.org', 'jacobin.com', 'motherjones.com', 'propublica.org', 'thefp.com', 'fortune.com', 'variety.com'];
export const SOCIAL = ['x.com', 'twitter.com', 'threads.com', 'threads.net', 'bsky.app', 'reddit.com', 'substack.com'];
export const MATCHES = [...SOCIAL, ...NEWS].flatMap((d) => [`https://${d}/*`, `https://*.${d}/*`]);
