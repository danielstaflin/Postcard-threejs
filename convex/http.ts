import { httpRouter } from 'convex/server';

import { home } from './home';
import * as letterPage from './letterPage';
import { privacy, support, terms } from './pages';

const http = httpRouter();

// Postling's front page: see convex/home.ts.
http.route({ path: '/', method: 'GET', handler: home });

// The letter, in any browser: see convex/letterPage.ts.
http.route({ pathPrefix: '/c/', method: 'GET', handler: letterPage.get });
http.route({ pathPrefix: '/c/', method: 'POST', handler: letterPage.post });
http.route({ pathPrefix: '/w/', method: 'GET', handler: letterPage.asset });
http.route({ path: '/sw.js', method: 'GET', handler: letterPage.serviceWorker });

// The privacy policy and help page the App Store listing links to.
http.route({ path: '/privacy', method: 'GET', handler: privacy });
http.route({ path: '/support', method: 'GET', handler: support });
http.route({ path: '/terms', method: 'GET', handler: terms });

export default http;
