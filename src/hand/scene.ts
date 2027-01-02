import { envelopePen } from './layout';
import { loadCardFonts, loadPictures, paintAddress, paintBack, paintPs, picturesOn } from './paint';

/** What the 3D scene draws its paper with. Packed to public/scene/hand.js by `npm run scene:build`. */
Object.assign(window, { HandPaint: { envelopePen, loadCardFonts, loadPictures, paintAddress, paintBack, paintPs, picturesOn } });
