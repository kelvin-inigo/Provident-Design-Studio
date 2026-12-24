/* HELP CONTENT (2026-11-18, by request): the words of the Help page (#/help, help.js).
   Every article is one job someone does, written from CAS-OPS-GUIDE.md, with on-screen names
   in bold exactly as the studios print them. An article is shown only to the roles that do that
   job (who):
     a capability the admin sets under Access › Roles — design-cas, design-ops, tickets, posts,
       copy-en, copy-ar, view-adsets, arch — so a change there changes Help too;
     or a role family — smm, pm (performance marketing and the Digital Marketing Team), ct (both
       content roles), admin — for work that belongs to a role rather than a capability;
     or 'all' (everyone signed in) and 'out' (shown before signing in).
   A guide's picture is its first step's frame, or th: [frame, part] where another says it better.
   go: [button, where] is the guide's own way in: a route of Home, 'ops' (Start a post) or 'casv'.
   Voice: one thing per step, the button's own name in bold, no more than the step needs. Say what
   the page is called on screen (My work, All work), never an old name.
   Each step may point at a captured frame (f, in help/frames/) and a part of it (s, a rect
   recorded at capture time in help/frames.json). Frames are captured from the local test server
   with its demo data (tools/share-dev, /dev-seed), so the names in them are demo names.
   When a label, button or flow changes, change it here with the guide in the same pass. */
(function () {
  'use strict';
  var AREAS = [
    { k: 'cas', n: 'Campaign ads and video' },
    { k: 'ops', n: 'Organic posts' },
    { k: 'home', n: 'Your pages' }
  ];

  // each role: the part of Help it opens on, who it is in a sentence ("29 guides for …"), the three
  // guides that start it, and the words to try when a search finds nothing
  var ROLES = {
    designer: { area: 'cas', who: 'designers', start: ['home-read', 'cas-pickup', 'ops-start'], tips: ['pick up', 'copy check', 'export', 'unbranded'] },
    admin: { area: 'home', who: 'every role', start: ['home-access', 'home-read', 'home-engine'], tips: ['let in', 'roles', 'preview', 'engine'] },
    smm: { area: 'ops', who: 'social media', start: ['ops-start', 'ops-move', 'ops-publish'], tips: ['draft', 'send to designer', 'posted'] },
    pm: { area: 'cas', who: 'performance marketing', start: ['home-ticket', 'home-status', 'cas-package'], tips: ['ticket', 'download package', 'launch'] },
    dmt: { area: 'cas', who: 'the Digital Marketing Team', start: ['home-ticket', 'home-status', 'cas-package'], tips: ['ticket', 'download package', 'launch'] },
    cten: { area: 'ops', who: 'the content team', start: ['home-read', 'ops-copycheck', 'cas-copycheck'], tips: ['approve', 'show all sizes'] },
    ctar: { area: 'cas', who: 'the content team', start: ['home-read', 'cas-copycheck', 'home-status'], tips: ['approve', 'translation'] },
    ct: { area: 'ops', who: 'the content team', start: ['home-read', 'ops-copycheck', 'cas-copycheck'], tips: ['approve', 'show all sizes'] },
    ai: { area: 'home', who: 'AI Engineers', start: ['home-engine', 'home-viewonly', 'home-status'], tips: ['timeline', 'alerts', 'view only'] },
    other: { area: 'home', who: '', start: ['home-read', 'home-status', 'home-account'], tips: ['my work', 'sign out'] }
  };

  var A = [
    // ═════════════ HOME ═════════════
    { id: 'home-signin', area: 'home', group: 'Signing in', who: ['out', 'all'], min: 1,
      title: 'Sign in and get access',
      sum: 'Use your @providentestate.com Google account. The first time, the admin lets you in.',
      steps: [
        { t: 'Open the home page and press **Sign in with Google**. Pick your **@providentestate.com** account.', f: 'gate', s: 'signin' },
        { t: 'The first time, you land on **Waiting for access**. Add a note, say what you need to do, and press **Send to the admin**.' },
        { t: 'Keep the page open: it lets you in by itself once the admin says yes. Declined or removed? Write a note and press **Ask again**.' }
      ],
      more: ['Review links (a content-team or performance-marketing link) open without signing in: the link is its own key.',
        'The studios opened straight off the disk with no internet open without the sign-in screen.'] },

    { id: 'home-phone', th: ['menu', 'menu'], area: 'home', group: 'Signing in', who: ['all'], min: 2,
      title: 'Put PDS on your phone',
      sum: 'An icon on the iPhone’s home screen, signed in with a code from your computer.',
      steps: [
        { t: 'On the iPhone open PDS in Safari, tap **Share**, then **Add to Home Screen**. The **PDS** icon opens it full screen, like an app.' },
        { t: 'On a computer where you are signed in, click your photo at the top right and press **Sign in a phone**. It shows a QR code, with letters under it.', f: 'menu', s: 'menu' },
        { t: 'In the app tap **Sign in with Google**, then **Scan the code**, and point the phone at the computer. Or type the letters and tap **Sign in**.' }
      ],
      more: ['Scan from inside PDS, not with the iPhone’s Camera app.',
        'A code works once, for five minutes, and signs in as you: do not share it. Signing out on one signs out the other.',
        'No computer near? In Safari on the phone, **More › Sign in a phone** makes a code to type.',
        'On a computer, your photo › **Install PDS as an app** gives PDS its own window and icon, in Chrome.'] },

    { id: 'home-read', area: 'home', group: 'Getting around', who: ['all'], min: 2,
      title: 'See what is waiting on you',
      sum: 'Everything waiting on you, the most pressing first.',
      go: ['Open My work', '#/'],
      steps: [
        { t: 'The big card is **Next up**: the one campaign or post most worth doing now, when it is due, and one button that moves it on.', f: 'home', s: 'first' },
        { t: 'The other cards in **Your queue** wait on you too. The arrow opens each one.', f: 'home', s: 'queue' },
        { t: 'Four figures sum it up: what waits on you, what is due soon, what is overdue, and what is with others.', f: 'home', s: 'stats' },
        { t: 'Beside them, the steps of Next up: which are done, where it is now, and what comes next.', f: 'home', s: 'steps' },
        { t: '**With others** is what you sent on. **See everything** opens **All work**.', f: 'home-list', s: 'others' }
      ],
      more: ['It reads Google Drive by itself about every minute while it is open. **Refresh** reads it now.',
        'The first time on a computer it asks you to **Connect Google Drive**.'] },

    { id: 'home-status', area: 'home', group: 'Getting around', who: ['all'], min: 3,
      title: 'Find anything on All work',
      sum: 'Every campaign and post, who has it and when it is due.',
      go: ['Open All work', '#/tracker'],
      steps: [
        { t: 'Open **All work** in the top bar. What waits on you comes first, then what is overdue, then the rest.', f: 'status', s: 'list' },
        { t: 'Narrow it to **Campaigns** or **Posts**, or type part of a name in **Find by name**.', f: 'status', s: 'kinds' },
        { t: '**Filter** picks a stage, a due date or a person. Each choice shows how many it holds.', f: 'status-filter', s: 'menu' },
        { t: '**Sort** puts the list in order of what needs attention, the due date, the last change, the name or the stage.', f: 'status', s: 'sort' },
        { t: 'Click a name to open its page: who it waits on, its steps, and your buttons.', f: 'item-cas', s: 'phases' }
      ] },

    { id: 'home-ticket', th: ['new-cas', 'form'], area: 'home', group: 'Starting work', who: ['tickets'], min: 3,
      title: 'File a campaign as a ticket',
      sum: 'Set up a campaign on the home page and hand it to a designer.',
      go: ['File a ticket', '#/new/cas'],
      steps: [
        { t: 'Press **New** in the top bar (**New ticket** for performance marketing).', f: 'home', s: 'new' },
        { t: 'Type the campaign’s name, paste the **Brief** (the script, fact sheet or WhatsApp brief) and **Attach files**. Under **Details** set **Product**, **Look**, **Deadline** and **Phase**. **Drive folder** can stay empty.', f: 'new-cas', s: 'form' },
        { t: 'Under **Who it’s for**, keep **Broad reach** until phase 3, or pick **Audience-based** for a design per audience. Press **AED**, **USD** or **EUR** for each market, and the **Arabic** switch for an Arabic version. The bar counts the projects you will get.', f: 'new-cas-who', s: 'aud' },
        { t: 'Press **File as ticket**. Pick which designer picks it up. It waits for them on **My work**.' }
      ],
      more: ['A designer can press **Start designing** instead: it files the same ticket and opens the first audience in CAS.',
        'Every design delivers **Static** and **Animated**, in English and in Arabic where it has Arabic. The campaign delivers one **MVP video**, in English.'] },

    { id: 'home-post', area: 'home', group: 'Starting work', who: ['posts', 'design-ops'], min: 2,
      title: 'Start an organic post',
      sum: 'New › An organic post opens OPS on Start a post.',
      go: ['Start a post', 'ops'],
      steps: [
        { t: 'Press **New** and pick **An organic post** (a social media manager’s button reads **New post**).', f: 'new', s: 'ops' },
        { t: 'OPS opens on **Start a post**: type the name, set **Due**, write the brief, attach files, then pick a template.', f: 'ops-start', s: 'name' },
        { t: 'The rest is in OPS: see **Start a post: Just me or Hand it on**.' }
      ] },

    { id: 'home-projects', area: 'home', group: 'Getting around', who: ['design-cas', 'design-ops', 'posts'], min: 1,
      title: 'Reopen a saved project',
      sum: 'Projects lists every saved project from both studios.',
      go: ['Open Projects', '#/projects'],
      steps: [
        { t: 'Open **Projects** in the top bar. Campaign ads are grouped by campaign, newest first; each card shows its audience, its language and when it was saved.', f: 'projects', s: 'grid' },
        { t: 'Click a card to open it in its studio. **Find by name** narrows the list.' },
        { t: 'The first button in the studio’s top bar takes you back: **Campaign** in CAS, **Post page** in OPS, or **Projects** when it belongs to neither.' },
        { t: 'Only saved projects are listed. A save, an export into the Source folder, or opening a project file all count.' }
      ],
      more: ['A campaign project opens in the window you are in. The first button in CAS’s top bar goes back to the campaign, and saves on the way.',
        'Hold **⌘** (Ctrl on Windows) as you click to open it in a new window.'] },

    { id: 'home-phone-work', th: ['home', 'first'], area: 'home', group: 'Getting around', who: ['design-cas', 'design-ops', 'posts'], min: 2,
      title: 'Work on a phone',
      sum: 'The same projects, laid out for a thumb.',
      steps: [
        { t: 'The pages are along the foot of the screen: **My work**, **All work**, **New**, **Projects** and **More**. **More** holds Help, your access and **Sign out**.' },
        { t: 'A project opens in **Ad set** (CAS) or **Guided** (OPS). The **‹** at the top left goes back to Home.' },
        { t: '**⋯** at the top right holds the rest: the project’s name, **Preview**, **Share and export**, **Save** and **Projects**.' },
        { t: 'In **Design** or **All controls**, the icons at the foot open the panels. Each is a sheet over the lower half, so the canvas stays in view. Drag its handle up for more room, down to close it.' },
        { t: 'To reframe a photo, drag it with one finger and pinch it with two, then press **Done**.' }
      ],
      more: ['**Undo** shows at the top once there is something to undo.'] },

    { id: 'home-viewonly', area: 'home', group: 'Getting around', who: ['view-adsets'], min: 2,
      title: 'Follow campaigns without working on them',
      sum: 'Every campaign on All work, read-only.',
      go: ['Open All work', '#/tracker'],
      steps: [
        { t: '**All work** lists every campaign with its step, who has it and when it is due. Nothing waits on you.', f: 'status', s: 'list' },
        { t: 'A campaign opens on its page marked **View only**: its phases, every audience and its designs, the video, and the whole **Activity** log.', f: 'item-cas', s: 'phases' },
        { t: 'There is nothing to press. A team link sent to you says **This isn’t your view**.' }
      ] },

    { id: 'home-account', area: 'home', group: 'Getting around', who: ['all'], min: 1,
      title: 'Your account, the theme and signing out',
      sum: 'Your photo at the top right holds your role and Sign out.',
      steps: [
        { t: 'Click your photo (or initials) at the top right: it shows your name, email and role, **Your access**, and **Sign out**.', f: 'menu', s: 'menu' },
        { t: 'The sun/moon button switches light and dark. The studios share the setting.', f: 'menu', s: 'theme' },
        { t: 'The **provident. DESIGN STUDIO** wordmark in either studio brings you back here.' }
      ] },

    { id: 'home-access', area: 'home', group: 'Admin', who: ['admin'], min: 4,
      title: 'Let people in, set roles, preview as',
      sum: 'Access is the admin’s: requests, people, what each role opens, and the activity log.',
      go: ['Open Access', '#/access'],
      steps: [
        { t: 'Open **Access**. The badge counts people waiting. **Requests** shows each with their note: pick a role and press **Let in**, or **Decline**.', f: 'access', s: 'req' },
        { t: 'A team that isn’t listed? Pick **New role…** at the end of the dropdown, type its name and press **Add role**.' },
        { t: '**People** changes a role or removes access (they are out within five minutes).' },
        { t: '**Roles** is one row per capability, one tick per role. Change the ticks and **Save changes**. Help follows it: each role sees the guides for what it opens.', f: 'access-roles', s: 'table' },
        { t: '**Preview the home as** shows the home, the studios and this Help as a role or one person sees them. **End preview** comes back.', f: 'access', s: 'pv' }
      ],
      more: ['A step you press while previewing is really taken.',
        '**Let people in** is always the admin’s alone.'] },

    { id: 'home-engine', area: 'home', group: 'Admin', who: ['arch'], min: 3,
      title: 'Read the Engine',
      sum: 'How PDS is built, what is live, and whether every connection works.',
      go: ['Open the Engine', '#/engine'],
      steps: [
        { t: 'Open **Engine** in the top bar. **In production** is the deployment the site runs now.', f: 'engine', s: 'prod' },
        { t: '**How it connects** maps every part of PDS and every outside service. Lines are green when working, amber when slow, red when down, grey when not set up.' },
        { t: '**Alerts** tell you when a connection stops working, on any page of the home. **Turn on desktop alerts** sends them to the desktop too.' },
        { t: 'The **Timeline** lists every commit on main with its area and whether it went live. **Find a commit** searches the messages.' }
      ] },

    // ═════════════ CAS ═════════════
    { id: 'cas-pickup', area: 'cas', group: 'From ticket to package', who: ['design-cas'], min: 3,
      title: 'Pick up a ticket and fill the copy',
      sum: 'Open the ticket, pick it up, paste the copy and fill.',
      go: ['Open All work', '#/tracker'],
      steps: [
        { t: 'Open the ticket from **My work** or **All work**: its brief, files and audiences. Press **Pick up**.', f: 'item-ticket', s: 'pick' },
        { t: 'A new project opens as the first audience, in English, on the **Ad set** tab.' },
        { t: 'Paste the copy into **Copy**: the audience name and a colon, then one line per part in reading order, the button last. Check where each line lands, then press **Fill with the … copy**.' },
        { t: 'Already have the design? **Use an existing design** on the ticket picks a saved project instead.' }
      ],
      more: ['A line with a colon, a percentage, a date or a price becomes a **key fact**; any other extra line becomes a **tag chip**.',
        'An Arabic project takes no pasted copy: Claude writes it from the English layout.'] },

    { id: 'cas-build', area: 'cas', group: 'Design an ad', who: ['design-cas'], min: 4,
      title: 'Build an ad: components, styles and sizes',
      sum: 'The left rail is what is on the ad; This component edits the one you picked.',
      steps: [
        { t: '**On this ad** lists the components in reading order under **Top** and **Bottom**. Drag a row to reorder; the eye hides it on this variant.', f: 'cas-design', s: 'rail' },
        { t: '**Add a component** at the foot of the rail adds Eyebrow, Headline, Hook, Body, Price, Key facts, Tags, Bullets, Steps, Button, Graphic, Divider or Spacer.', f: 'cas-design', s: 'add' },
        { t: 'Click a component on the canvas and type in **This component**. **Style** shows every style with your words; **Size** is **S**, **M**, **L** or **XL**.', f: 'cas-design', s: 'comp' },
        { t: 'The small bar on the canvas moves it, sends it **Top** or **Bottom**, hides or deletes it. Its first button turns it into another kind.' }
      ],
      more: ['Under **Custom** is the **Glass card**: a label, a headline, a line, a paragraph and a round badge on glass that bends the photo behind it. Its styles are **Navy glass**, **Clear glass** and **Light glass**.'] },

    { id: 'cas-layout', area: 'cas', group: 'Design an ad', who: ['design-cas'], min: 3,
      title: 'Layout, the photo and the 40% rule',
      sum: 'Point at a layout choice and the canvas previews it before anything changes.',
      steps: [
        { t: '**Layout** on the right: **Copy** (At the top, Split, At the bottom), **Logo** (left or centre, never right) and **Align**. Point at one to preview it; click to keep it.', f: 'cas-design', s: 'layout' },
        { t: 'Under each canvas, **Copy N%** shows how much of the ad the copy covers. Over 40% it turns amber: the picture should always outweigh the words.', f: 'cas-design', s: 'pct' },
        { t: '**Background image › Photo** sets the photo. Double-click it on the canvas to reframe.' },
        { t: '**Preview** in the top bar shows the ad on three phones, Feed, Reels and Story, for Facebook or Instagram.' }
      ],
      more: ['**Scrim** is the wash behind the copy. **Side** brings it in from the copy’s side, so the other half of the photo stays clear; **Top and bottom** is the usual one, and the only one on the 9:16.'] },

    { id: 'cas-assisted', area: 'cas', group: 'Design an ad', who: ['design-cas'], min: 3,
      title: 'Have Claude design three ads',
      sum: 'Assisted turns a photo and a brief into three designs you can edit.',
      steps: [
        { t: 'Press **Assisted** in the top bar.', f: 'cas-design', s: 'mode' },
        { t: 'It uses the photo already on the ad. **Change photo** puts another one on the ad straight away.', f: 'cas-assist', s: 'photo' },
        { t: 'Write the brief: the project, price, payment plan, handover, who it is for and what the button says. **Use this ad’s words** fills it from the design.', f: 'cas-assist', s: 'brief' },
        { t: 'Tick **Keep my words** when the copy is approved. Claude then only chooses the layout.', f: 'cas-assist', s: 'keep' },
        { t: 'Press **Design three ads**. It usually takes under a minute, and carries on if you close the window.', f: 'cas-assist', s: 'go' },
        { t: 'Click the design you like and read **Check before you use it**: facts that are missing or need proof. To adjust all three, type in **Ask for a change** and press **Change the designs**.', f: 'cas-assist', s: 'designs' },
        { t: '**Use this design** puts it on the open variant. Finish it in **Design** like any ad; **Undo** brings the old one back.' }
      ],
      more: ['It replaces the words and the layout; graphics you added stay. Variants of a single ad share their words, so the others take the new words too.',
        'It writes English. Make the Arabic from the finished English.',
        'Read the small words on every size before you export.'] },

    { id: 'cas-free', area: 'cas', group: 'Design an ad', who: ['design-cas'], min: 2,
      title: 'Place each component anywhere',
      sum: 'Free layout lets you drag every part of the ad where you want it.',
      steps: [
        { t: 'Under **Layout**, set **Arrangement** to **Free**, the second button. Nothing moves yet, and the other sizes keep their own layouts.', f: 'cas-free', s: 'arr' },
        { t: 'Drag a component on the canvas. Its box wraps closely around its words and stays inside the margins. Lines show as you drag, and it snaps to them; hold **⌥** to place it freely.', f: 'cas-free', s: 'canvas' },
        { t: 'The two grips on its sides set its width, and the words rewrap. A price or a button has no grips.', f: 'cas-free', s: 'canvas' },
        { t: 'Or let CAS place the copy. On **Focal point** press **Set** and click what must stay clear.', f: 'cas-free', s: 'focal' },
        { t: '**Recommended layout** puts the copy on the quietest parts of the photo. Drag to fine-tune.', f: 'cas-free', s: 'rec' }
      ],
      more: ['A box stays where you put it: change its words and it refits around them from the same top edge.',
        '**Undo** takes back a drag or a new width. **Stacked** goes back to the top and bottom stacks.'] },

    { id: 'cas-genfill', th: ['cas-design', 'plates'], area: 'cas', group: 'Design an ad', who: ['design-cas'], min: 3,
      title: 'Make a photo fill another shape',
      sum: 'Generative fill adds more of the scene around the photo instead of cropping it.',
      steps: [
        { t: 'A square photo is cropped to fit the 9:16 and the 1.91:1. Generative fill paints more of the scene around it instead.', f: 'cas-design', s: 'plates' },
        { t: 'In the **Photo** row press **Generate**, after **Reframe**. Pick the **Engine**: **Nano Banana 2.1** shows its price in credits; **Firefly** uses your Adobe account.' },
        { t: 'Pick the size, then drag the **crosshair** onto what must stay in view. The blurred bands are what will be painted.' },
        { t: 'Choose 1, 2 or 3 **Variations** and press **Generate**. Nothing is spent before that. It takes about a minute: **Keep working in the background** lets you carry on.' },
        { t: 'When the pill at the bottom left says it is ready, press **Review**, pick one, then **Use on** that size. Nothing is placed by itself.' }
      ],
      more: ['The size gets its own photo; the main photo and the other sizes stay as they were. **Use on 1:1** replaces the main photo.',
        'In OPS the same **Generate** is on a page’s **Background picture**.'] },

    { id: 'cas-people', area: 'cas', group: 'Design an ad', who: ['design-cas'], min: 2,
      title: 'Add people to a photo',
      sum: 'Paints people into an empty scene. Two credits, about a minute.',
      steps: [
        { t: 'Open **Background image**, under **This component**, and press **Add people to this photo**, under the photo. A size with its own photo has its own button.', f: 'cas-design' },
        { t: '**Who and what** is optional, such as *a couple having coffee on the terrace*. Left empty, it adds two to four people. They are always made up, so don’t name anyone.' },
        { t: 'Press **Add people · 2 credits**. **Keep working in the background** lets you carry on.' },
        { t: 'Switch between **Before** and **With people**. Each outline is a change: click one to put the original back there.' },
        { t: 'Check hands, faces and that nobody already in the photo was swapped, then press **Use this photo**. The framing stays the same.' }
      ],
      more: ['**Undo** brings the original back until you close or reload CAS. Keep the original file.'] },

    { id: 'cas-variants', area: 'cas', group: 'Design an ad', who: ['design-cas'], min: 3,
      title: 'Variants, sizes, carousels and banners',
      sum: 'One design, every Meta size; up to three variants; a carousel of ten pages.',
      steps: [
        { t: 'The canvases run 1:1, Portrait 3:4, 9:16 and Horizontal 1.91:1. Each mirrors the 1:1 until you press its **link** button; the **eye** hides a size from export.', f: 'cas-design', s: 'plates' },
        { t: 'The **+** at the foot of the canvas, **Add Variant**, copies the one you are on (up to three). Words are shared; layout, style and photo are per variant.', f: 'cas-design', s: 'addv' },
        { t: 'The sliders beside it, **All variants**, hold the settings of the whole project: **Single** or **Carousel**, **QR code**, **Partner logo** and **Typeface** (English or Arabic, which mirrors the ad).', f: 'cas-allvar', s: 'panel' },
        { t: 'The **Eventbrite banner** row adds 1880 × 940 and 758 × 380. Banners never carry a QR code.' }
      ] },

    { id: 'cas-handoff', area: 'cas', group: 'From ticket to package', who: ['design-cas'], min: 3,
      title: 'Send to copy check, the next audience and the Arabic',
      sum: 'The top bar always offers the next move.',
      steps: [
        { t: 'Beside **Ad set | Design | Assisted**, four small bars show the step, with the market, audience and language. The button beside them is the next thing to do.', f: 'cas-design', s: 'step' },
        { t: 'Press **Send to copy check**. One sheet shows who gets it, anything missing, and a note box. For another task (**Arabic**, **Animated**, **Video**, **Design**, **Done**) press **Something else**.' },
        { t: 'Then **Create next audience** opens the next planned audience with the copy already there: **Fill**, design, send.' },
        { t: 'Once an audience’s English is approved, **Make the Arabic** copies the design in the Arabic typeface, laid out right to left, with the words written in Arabic.' }
      ],
      more: ['Signed off before it came in? **Something else › Done** marks it approved and done in one step. Once approved, a design reads **Done** with nothing more to press.',
        'Sending to copy check also posts to the **Paid Ads Hub** channel in Roam.'] },

    { id: 'cas-carry', th: ['cas-design', 'step'], area: 'cas', group: 'From ticket to package', who: ['design-cas'], min: 2,
      title: 'Put a revised design on the Arabic',
      sum: 'The layout goes across; the approved words stay.',
      steps: [
        { t: 'Changed the English after its Arabic was made? Open the English project on its **Ad set** tab. There is no need to make the Arabic again.' },
        { t: 'Press **Carry design to Arabic**. On the Arabic project the button reads **Carry design to English** and goes the other way.' },
        { t: 'A summary lists the parts that keep their words, any new part with no Arabic yet, and any part that goes. **Write the new Arabic** has Claude write those lines only.' },
        { t: '**Open the Arabic** to look at it. **Undo** puts it back as it was.' }
      ],
      more: ['An approved Arabic stays approved. **Reopen translation check** is offered when new parts were added.',
        'Arabic type is taller: check **Copy N%** under the canvas afterwards.'] },

    { id: 'cas-adset', area: 'cas', group: 'From ticket to package', who: ['design-cas'], min: 4,
      title: 'Run an ad set from its page',
      sum: 'Phases, audiences, designs and looks, laid out the way the ad set is built.',
      go: ['Open All work', '#/tracker'],
      steps: [
        { t: 'Open the ad set from **All work**. At the top: its name, status and dates, then **Drive folder**, **Add a project** and **Ad set settings** at the right.', f: 'item-cas', s: 'head' },
        { t: 'A tab per phase, and **Add phase**. **Waiting on** names each person and shows the designs they have; press one to jump to it. The counts are at the right.', f: 'item-cas', s: 'phases' },
        { t: 'One section per audience, English and Arabic side by side. Press a picture to open the design; press **Send to copy check** to hand it on. A dashed place says how it starts: **Start the English**, **Start the Arabic**, **Start the unbranded**.', f: 'item-cas-aud', s: 'aud' },
        { t: 'The **⋯** beside a design holds **Change audience**, **Mark as animated** and **Remove**. There are no team links: everyone opens the app and finds the campaign under **My work**.' }
      ],
      more: ['Reach is set per phase: press **Broad** on a phase for one Broad audience.',
        'With more than one phase, **Ad set settings › Designs** is a table: press **AR** where an audience meets a phase to switch its Arabic on or off there.',
        'Drive follows the page: moving, renaming and removing change the Drive folder too.'] },

    { id: 'cas-outside', area: 'cas', group: 'From ticket to package', who: ['design-cas'], min: 2,
      title: 'Add a design made outside CAS',
      sum: 'Upload finished images into an audience slot; they follow the same steps.',
      steps: [
        { t: 'On the ad set page, press **Upload instead** under **Start the English** or **Start the Arabic**.', f: 'item-cas-start', s: 'up' },
        { t: 'Name it, then drop a PNG or JPG into each shape the ad runs in: **Feed 1:1**, **Portrait 3:4**, **Story 9:16**, **Horizontal 1.91:1**. The Feed and Story also take **Add the animated MP4**.' },
        { t: 'A file that is not the slot’s shape says **Meta may crop it**; it still uploads. Press **Upload design**.' },
        { t: 'The tile says **Made outside CAS**. Send it to copy check as usual; click it to replace its files.' }
      ],
      more: ['The content team checks its words in the images. Performance marketing’s package carries its images and MP4s like any design.'] },

    { id: 'cas-unbranded', area: 'cas', group: 'Design an ad', who: ['design-cas'], min: 2,
      title: 'Make an unbranded ad',
      sum: 'No wordmark, no QR, its own colours and fonts.',
      steps: [
        { t: 'Use the **Provident | Unbranded** switch at the bottom left of the canvas. It applies to the whole project.', f: 'cas-design', s: 'brand' },
        { t: 'Press **Unbranded** again to open its panel: **Colour** (read from the photo; lock any you pick), **Type**, **Shape** and **Saved**.' },
        { t: 'Switch back to **Provident** any time: the Provident look returns exactly as it was.' }
      ] },

    { id: 'cas-export', area: 'cas', group: 'Export', who: ['design-cas'], min: 2,
      title: 'Export, and see everything you exported',
      sum: 'Share › pick a format › one button. Every export overwrites the last.',
      steps: [
        { t: 'Open **Share**, check the **Campaign name**, pick **JPEG**, **PNG**, **SVG** or **PDF**, then press the button (it says what it will do, e.g. **Export 6 JPEGs**).', f: 'cas-share', s: 'panel' },
        { t: 'Files land flat in the Source folder: `<name>_Variant A_feed.jpg`, `_Portrait_3x4`, `_Story`, `_Landscape_1.91x1`.' },
        { t: '**Share › View exported ads** opens every audience you exported, with **Download** per audience and **Images | Edit text**.' }
      ] },

    { id: 'cas-animated', area: 'cas', group: 'Export', who: ['design-cas'], min: 3,
      title: 'The Animated deliverable: a video background',
      sum: 'The same design with a video behind it, on the 1:1 and the 9:16.',
      steps: [
        { t: '**Background image › Background › Video**. **Add a video**: **Generate from the photo**, **Upload a clip**, or **Edit in CASV**.', f: 'cas-design' },
        { t: '**Generate from the photo** opens the camera move, length and quality. The price comes first, and nothing is spent until you say yes. It needs CASV running on the same computer.' },
        { t: 'A photo wider than 9:16 shows **Extend to 9:16**. **Yes** (the default) has Nano Banana 2.1 add more of the scene above and below it before the clip is made, so nothing is cropped (2 credits more). **No** crops the centre.' },
        { t: '**Share › Animated › Export animated** records the 1:1 and 9:16 as MP4. Keep the tab in front.' }
      ] },

    { id: 'cas-copycheck', th: ['ct-link', 'words'], area: 'cas', group: 'Copy check', who: ['copy-en', 'copy-ar'], min: 3,
      title: 'Check a campaign’s copy',
      sum: 'Every project’s words, beside its images.',
      go: ['Open My work', '#/'],
      steps: [
        { t: 'A campaign waiting on you is on **My work**. Open it and press **Check the copy** at the top of its page.', f: 'home-ct', s: 'queue' },
        { t: 'Every project is listed on the left. **To check** is yours to do.', f: 'ct-link', s: 'go' },
        { t: 'Change the words here. The picture beside them follows as you type, and the designer sees it within seconds.', f: 'ct-link', s: 'words' },
        { t: '**Show all sizes** brings in the other shapes. **Approve English copy** (**Approve translation** for the Arabic) signs it off.', f: 'ct-link', s: 'approve' }
      ],
      more: ['Signed in with Google, you only see your language’s approve button.'] },

    { id: 'cas-package', th: ['pm-link', 'files'], area: 'cas', group: 'From ticket to package', who: ['pm'], min: 3,
      title: 'Download the package and launch',
      sum: 'Every audience’s images and the video, always the latest.',
      go: ['Open My work', '#/'],
      steps: [
        { t: '**My work** lists each campaign with something ready. **Download what is ready** opens it there; otherwise open the campaign and press **Open the package**.', f: 'pm-link', s: 'bar' },
        { t: 'Each audience is a row on the left. Pick one to see its images, then press **Download**.', f: 'pm-link', s: 'rows' },
        { t: '**Download package** takes everything; **Download 4 of 7** takes what is ready so far. You don’t have to wait for the copy approvals. The zip holds a **Static** folder, an **Animated** folder and the MVP video.', f: 'pm-link', s: 'bar' },
        { t: '**Images | Edit text** switches to the words: change them and the images update as you type. Words are all it can change.' },
        { t: 'Once the ads run, press **Launch** on **My work**. The campaign then reads **Launched** and closes.' }
      ] },

    { id: 'casv-make', area: 'cas', group: 'Video', who: ['design-cas'], min: 5,
      title: 'Make the MVP video in CASV',
      sum: 'CASV, the Video Studio, runs on your own computer. Its four steps are along the top.',
      go: ['Open the Video Studio', 'casv'],
      steps: [
        { t: 'The steps along the top are the order of the work: **Script**, **Media**, **Generate**, **Edit**. Start on any of them.', f: 'casv', s: 'steps' },
        { t: '**Media** is where files come in: drop them, take photos **From a PDF**, or bring in **Higgsfield** clips.', f: 'casv-media', s: 'in' },
        { t: 'On **Edit**, the left side is what you can add: **Media**, **Audio**, **Text** and **Mograph**.', f: 'casv', s: 'lib' },
        { t: 'On the timeline, trim an edge, drag to reorder, and press **S** to cut at the playhead. With **Ripple** on, what follows closes the gap.', f: 'casv', s: 'tl' },
        { t: '**Selected** holds the settings of what you picked. **Voice & music** makes the voiceover and the track.', f: 'casv', s: 'insp' },
        { t: 'Check it in **9:16** and in **1:1** at the top. **Export** saves the video, or a single frame.', f: 'casv', s: 'top' }
      ] },

    { id: 'casv-script', area: 'cas', group: 'Video', who: ['design-cas'], min: 3,
      title: 'Start a video from a script',
      sum: 'Choose the script and its brochure: CASV lays out the first cut, scene by scene.',
      go: ['Open the Video Studio', 'casv'],
      steps: [
        { t: 'The video-script skill in Claude writes the script as a Markdown file (.md). In CASV open **Script**, press **Import a script**, and choose the script and its brochure PDF together.', f: 'casv-script', s: 'steps' },
        { t: 'Each scene becomes a card: its photo from the brochure, its time, its words and its voice line. The last scene becomes the end card.', f: 'casv-script', s: 'scene' },
        { t: '**Still needed** lists what is missing, such as a line that still says [NEED: …].', f: 'casv-script', s: 'need' },
        { t: '**Voice & music** has the voice lines ready, and says when they are too short or too long for the video. **Make voiceover** shows its price first.', f: 'casv-script', s: 'voice' },
        { t: '**Next: Generate** goes on to the photos. The script’s camera moves are already chosen there; nothing is queued or spent yet.', f: 'casv-script', s: 'next' }
      ],
      more: ['**Export** and **Send to CAS** ask first while any text still says [NEED: …].'] },

    { id: 'casv-animate', area: 'cas', group: 'Video', who: ['design-cas'], min: 4,
      title: 'Turn a photo into video',
      sum: 'Pick a camera move, check the prompt and the price, then generate.',
      go: ['Open the Video Studio', 'casv'],
      steps: [
        { t: 'Open **Generate**. Every photo on the timeline is a shot, with its camera move and its price.', f: 'casv-gen', s: 'shots' },
        { t: 'Click a shot and pick its **Camera move**. The picture in the middle plays it on your photo.', f: 'casv-gen', s: 'moves' },
        { t: 'Set the **Model**, **Length** and **Quality** under it. The price follows.', f: 'casv-gen', s: 'take' },
        { t: '**Extend to 9:16** adds more of the scene above and below a wide photo instead of cropping it, for 2 credits. The photo itself stays as it is.', f: 'casv-gen', s: 'ext' },
        { t: '**People**: **In the scene** lets people already in the photo carry on with what they are doing. **Walk in** has someone enter. **No** keeps it empty.', f: 'casv-take', s: 'people' },
        { t: '**Prompt** is exactly what Higgsfield gets. Type in it, or press **Have Claude write it from the photo**: about a minute, and free.', f: 'casv-take', s: 'prompt' },
        { t: '**Generate this one**, or tick several and generate them together. CASV shows the exact price and waits for your yes. The finished clip takes the photo’s place.', f: 'casv-take', s: 'one' }
      ],
      more: ['**MAGI-2** is the model a new shot starts with. **MUSE Video** uses the photo as a reference, so the clip may not open on it exactly.',
        '**Add it to the queue for Claude instead** waits for **/animate-photos** in Claude, which writes the prompt from the photo first.'] },

    { id: 'casv-previz', th: ['casv-gen', 'shots'], area: 'cas', group: 'Video', who: ['design-cas'], min: 5,
      title: 'Plan a shot in 3D with Previz',
      sum: 'Set the camera and walk a person through the room; the take follows your plan.',
      go: ['Open the Video Studio', 'casv'],
      steps: [
        { t: 'Open **Generate** and click a shot.', f: 'casv-gen', s: 'shots' },
        { t: 'Press **Previz** above the picture, or **Plan it in 3D** on the right, and say **What happens in the shot**, for example a woman walks to the window while the camera moves in.' },
        { t: '**Build it from the photo** has Claude make a simple 3D copy of the room, in one to two minutes, free. **Start empty** gives you a bare floor.' },
        { t: '**Open the stage**, place the camera and the people, then press **Use this plan**. The plain shapes are only stand-ins: your photo stays the look.' },
        { t: 'Generate the shot as usual. Only **MAGI-2** and **Seedance 2.5** can follow a plan. **Follow the plan › No** leaves it out.' },
        { t: 'Not right? **Change the plan** brings the photo and the stage back for another take. The first take stays in **Your media**.' }
      ] },

    { id: 'casv-cut', th: ['casv', 'tl'], area: 'cas', group: 'Video', who: ['design-cas'], min: 4,
      title: 'Cut, speed up and join clips',
      sum: 'Ripple, Trim, transitions and speed ramps on CASV’s timeline.',
      go: ['Open the Video Studio', 'casv'],
      steps: [
        { t: 'On **Edit**, drag a piece’s edge to trim it, or press **S** to cut at the playhead.', f: 'casv', s: 'tl' },
        { t: '**Ripple**, over the timeline, is on to start with: what follows closes up after a trim or a delete. Switch it off to change only the piece you touch.', f: 'casv' },
        { t: '**Trim** (or **T**) changes a cut without changing the video’s length. Drag where two pieces meet to move the cut, a clip’s name to slide it, or its picture to choose which part plays.', f: 'casv' },
        { t: 'Click the small square between two clips to add a **Transition**. Point at one to see it move, click to use it. **Lasts** sets its length; **Use on every cut** repeats it.', f: 'casv' },
        { t: 'Select a video clip for its **Speed ramp**: **Speed up**, **Slow down**, **Slow middle** or **Fast middle**. **Slow part** and **Fast part** set how far. **Remove** takes it off.', f: 'casv', s: 'insp' }
      ],
      more: ['**L** plays, and again plays faster; **J** plays backwards; **K** stops. **I** and **O** trim to the playhead.',
        'Dragging from the library puts a clip in between. Hold **⌘** to lay it over what is there, **⌥** to swap the clip under it.',
        'Music drops under the voice by itself: **Drops under the voice** sets how much.',
        'A video with captions also saves them as an .srt file when you **Export**.'] },

    { id: 'casv-text', th: ['casv', 'lib'], area: 'cas', group: 'Video', who: ['design-cas'], min: 3,
      title: 'Place a text and make it move',
      sum: 'Drag it on the picture, then choose its Effect.',
      go: ['Open the Video Studio', 'casv'],
      steps: [
        { t: 'On **Edit**, add one from **Text** on the left.', f: 'casv', s: 'lib' },
        { t: 'Drag it on the picture: a line shows where it will land and the others make room. Hold **⌥** for an exact height; **Esc** cancels.', f: 'casv' },
        { t: 'Under **Selected**, **Effect** is how it arrives: **Fade**, **Rise**, **Line by line**, **Word by word**, a **Focus pull**, or one of four **3D** moves.', f: 'casv', s: 'insp' },
        { t: 'Over a photo, **Parallax push in** and **Parallax drift** put the text between the people in front and the background.' },
        { t: 'Over a video clip, **Glued to a surface**, **Standing in the scene** and **Pinned to a point** move the text with the shot. **Follow again** has CASV track it afresh.' },
        { t: '**Play this text** shows the result.' }
      ],
      more: ['Tracking needs a clear, detailed surface behind the text; water and moving leaves do not hold it.',
        'Parallax uses the same cut-out service as OPS’s agent photos.'] },

    { id: 'casv-phone', th: ['casv', 'steps'], area: 'cas', group: 'Video', who: ['design-cas'], min: 1,
      title: 'Edit a video on a phone',
      sum: 'CASV with its steps at the foot of the screen.',
      steps: [
        { t: 'The four icons at the foot are **Script**, **Media**, **Generate** and **Edit**.' },
        { t: 'On **Edit**, **+** opens what you can add and the sliders open the settings. Both are sheets: pull one down to close it.' },
        { t: 'Swipe the timeline sideways to move along it. Tap an item to select it, then drag it.' },
        { t: '**⋯** at the top right holds the size, **Export the video**, **Send to CAS** and **Save to Google Drive**.' }
      ],
      more: ['Animating a photo and making a voiceover still need CASV’s helper, which runs on a Mac.'] },

    { id: 'casv-send', area: 'cas', group: 'Video', who: ['design-cas'], min: 3,
      title: 'Put the video on the ad set',
      sum: 'Send to CAS records both sizes; Add video puts them in the ad set.',
      go: ['Open the Video Studio', 'casv'],
      steps: [
        { t: 'Every campaign has an **MVP video** section on its page; there is no switch to turn on. Its placeholder says **Make the MVP video**.' },
        { t: 'In CASV press **Send to CAS**, the arrow beside **Export**. Name the video and press **Record and send**: it records the Reel, then the Square.', f: 'casv', s: 'send' },
        { t: 'On the ad set page press **Make the MVP video**, pick it under **From CASV**, choose its **Audience** and press **Add video**.', f: 'item-cas-vid', s: 'vid' },
        { t: 'Comments made on the ad set come back to CASV as numbered pins on its timeline. Fix, **Send to CAS** again, then **Replace video**.' }
      ] },

    { id: 'casv-review', area: 'cas', group: 'Video', who: ['design-cas', 'pm', 'ct', 'tickets'], min: 2,
      title: 'Review a video on the ad set',
      sum: 'Play it, comment on the timeline, download both sizes.',
      steps: [
        { t: 'Click the video’s picture on the ad set page. **Reel 9:16 | Square 1:1** switches size.', f: 'item-cas-vid', s: 'vid' },
        { t: 'Pause where something should change, write under **Comment at 0:12** and press **Add comment**. Each comment is a pin on the bar under the video.' },
        { t: '**Download Reel 9:16** and **Download Square 1:1** save the MP4s. Performance marketing also has **Video** in **Open the package**.' }
      ] },

    // ═════════════ OPS ═════════════
    { id: 'ops-start', area: 'ops', group: 'Make a post', who: ['posts', 'design-ops'], min: 3,
      title: 'Start a post: Just me or Hand it on',
      sum: 'Name it, brief it, choose who works on it, pick a template.',
      go: ['Start a post', 'ops'],
      steps: [
        { t: 'From **New › An organic post**, type the post’s name at the top, set **Due**, write a **Brief** and **Attach files**.', f: 'ops-start', s: 'name' },
        { t: '**Just me**: you make and export it here; it is not on All work. **Hand it on**: it gets its own Drive folder and goes Draft › Design › Copy check › Ready.', f: 'ops-start', s: 'who' },
        { t: 'Pick a template below. A Reel thumbnail always starts as Just me.', f: 'ops-start', s: 'tpl' }
      ] },

    { id: 'ops-guided', area: 'ops', group: 'Make a post', who: ['posts', 'design-ops'], min: 3,
      title: 'Make a post in the guided run',
      sum: 'One page of the post at a time, top to bottom.',
      go: ['Start a post', 'ops'],
      steps: [
        { t: 'The form heads with the page’s name and where it sits ("Page 2 of 6"). Each section shows **Done** or how many items are missing.', f: 'ops-guided', s: 'form' },
        { t: '**Next** checks the page and lists anything missing; click an item to jump to it.', f: 'ops-guided', s: 'next' },
        { t: 'The thumbnails under the preview are every page: a ring where you are, a red dot on one left with gaps.', f: 'ops-guided', s: 'pages' },
        { t: 'A page with a full photo can play a video: **Background picture › Video**, then **Generate from the photo**, **Upload a clip** or **Edit in CASV**. **Export animated** is on **Finish**.' },
        { t: 'The last tile is **Finish**: the look (wash, photo strength, panel colour, the 9:16 story), then **Save all**.' }
      ] },

    { id: 'ops-templates', area: 'ops', group: 'Make a post', who: ['posts', 'design-ops'], min: 2,
      title: 'Pick the right template',
      sum: 'Each template is a fixed layout: you fill it, the brand rules are kept for you.',
      steps: [
        { t: '**Just listed / sold**: one listing card; needs a QR code and a listing number. **Weekly listings**: a cover, up to 15 property pages, a closing slide.', f: 'ops-start', s: 'tpl' },
        { t: '**Top agents**: a cover and five ranking cards. **Top agent — solo**: one agent’s card. **Google reviews**: up to 10 review cards. **Congratulations award**: one card.' },
        { t: '**Carousel**: up to 10 pages, each with its own layout. **Reel thumbnail**: one 9:16 cover in 7 layouts.' }
      ] },

    { id: 'ops-all', area: 'ops', group: 'Make a post', who: ['posts', 'design-ops'], min: 2,
      title: 'All controls: the full editor',
      sum: 'The same form as the guided run, beside every page at once.',
      steps: [
        { t: 'Press **All controls** in the top bar. **Guided** brings you back.', f: 'ops-all', s: 'switch' },
        { t: 'The left rail is the post’s pages; click one to edit it, **Add page** where the template allows.', f: 'ops-all', s: 'pages' },
        { t: 'The right rail is the form for the page you are on. Each section folds from its heading.', f: 'ops-all', s: 'form' },
        { t: '**Post look** at the foot of the canvases holds the whole post: **Story 9:16**, wash, photo strength, panel colour, the logo.' }
      ] },

    { id: 'ops-move', area: 'ops', group: 'Hand-offs', who: ['posts', 'design-ops'], min: 3,
      title: 'Move a post on: Draft › Design › Copy check › Ready',
      sum: 'The top bar shows the post’s step and the one button for what you do next.',
      go: ['Open All work', '#/tracker'],
      steps: [
        { t: 'Beside **Guided | All controls** is the step and its button: **Send to designer** at Draft, **Send to copy check** at Design.', f: 'ops-guided', s: 'step' },
        { t: 'Or do it from the post’s page: the panel names who it waits on, and your buttons are in it. **⋯** holds the moves that skip or go back a step.', f: 'item-post', s: 'now' },
        { t: 'A step that names who gets it asks you to pick the person, with room for a note. The note is quoted on the post’s page and on their My work.' },
        { t: 'Every page of the post is beside the panel. Click a small picture to jump to that page.', f: 'item-post', s: 'pages' },
        { t: 'Click the step for the post’s panel: who did each step and when, **Back to draft** / **Back to design**, **Open on All work**, **Drive folder**.' },
        { t: 'A social media manager can press **Mark as done** to move a post straight to **Ready**.' }
      ] },

    { id: 'ops-copycheck', area: 'ops', group: 'Hand-offs', who: ['copy-en', 'copy-ar', 'ct'], min: 2,
      title: 'Check a post’s copy',
      sum: 'The words sit beside every page, right on the post’s page.',
      go: ['Open My work', '#/'],
      steps: [
        { t: 'A post waiting on your check is on **My work**. Open it.', f: 'home-ct', s: 'first' },
        { t: 'Every line of copy is on the left, headed by its page; every page renders on the right and updates as you type.', f: 'item-post-check', s: 'words' },
        { t: '**Approve copy** moves it to Ready. **Back to design** sends it back to the designer, with a note if you want one.', f: 'item-post-check', s: 'acts' }
      ] },

    { id: 'ops-publish', area: 'ops', group: 'Hand-offs', who: ['smm'], min: 2,
      title: 'Publish a Ready post',
      sum: 'The posts ready to publish are on My work.',
      go: ['Open My work', '#/'],
      steps: [
        { t: 'A Ready post is on **My work**: **Open the files** shows every exported image.', f: 'home-smm', s: 'first' },
        { t: '**Download** each, or **Download all**, or open the **Drive folder**.' },
        { t: 'Publish it, then press **Posted** on My work, the files or the post’s page. The post closes.' }
      ] },

    { id: 'ops-export', area: 'ops', group: 'Export', who: ['posts', 'design-ops'], min: 2,
      title: 'Export a post',
      sum: 'Save all on Finish, or Share › Format › one button.',
      steps: [
        { t: 'Use **Save all** on **Finish**, or open **Share**: set the file name, pick a **Format**, press the button.', f: 'ops-share', s: 'panel' },
        { t: 'Files go flat into the Source folder: `…_3x4` for the feed and `…_9x16` for the story when **Story 9:16** is on.' },
        { t: 'Every export is also saved to the post’s folder on Google Drive, by template. OPS asks before replacing files.' }
      ] },

    { id: 'ops-photos', area: 'ops', group: 'Make a post', who: ['posts', 'design-ops', 'design-cas'], min: 2,
      title: 'Photos: reframe, cut-outs and Photoshop',
      sum: 'Drop a picture on its box; its actions sit beside it.',
      steps: [
        { t: 'Drop a picture on its box, or click to choose. Then **Replace**, **Reframe**, **Photoshop** and **Remove** sit beside it.', f: 'ops-all', s: 'form' },
        { t: 'Agent photos lose their background automatically while the cut-out service runs on your computer.' },
        { t: '**Photoshop** opens the picture; save it there under the same name and the studio picks it up within seconds.' },
        { t: '**Generate**, on a page’s **Background picture**, paints more of the scene so the photo fills the **9:16 story** or the **3:4 feed**. Afterwards it reads **Regenerate** and starts again from the original.' }
      ] }
  ];

  // GETTING AROUND: each view, what its parts are. A view is shown when its 'who' matches.
  var VIEWS = [
    { id: 'v-home', area: 'home', n: 'My work', who: ['all'], f: 'home', pins: [
      ['first', 'Next up', 'The one thing most worth doing, with one button.'],
      ['queue', 'Your queue', 'Everything else that waits on you.'],
      ['stats', 'The figures', 'Waiting on you, due soon, overdue, with others.'],
      ['steps', 'Its steps', 'What is done, now and next for Next up.'],
      ['new', 'New', 'Follows your role: a campaign, a post or a ticket.'],
      ['nav', 'The pages', 'My work, All work, Projects, Help, and Access or Engine when your role has them.']] },
    { id: 'v-status', area: 'home', n: 'All work', who: ['all'], f: 'status', pins: [
      ['kinds', 'Campaigns or posts', 'Show both, or one kind.'],
      ['find', 'Find by name', 'Part of the name is enough.'],
      ['filter', 'Filter', 'By stage, due date or person.'],
      ['sort', 'Sort', 'What needs attention first, or your own order.'],
      ['list', 'The list', 'What waits on you, then the rest. Click a name for its page.']] },
    { id: 'v-adset', area: 'cas', n: 'An ad set', who: ['design-cas', 'tickets', 'pm', 'view-adsets', 'ct'], f: 'item-cas', pins: [
      ['head', 'The campaign', 'Name, status and dates.'],
      ['acts', 'Drive and settings', 'Drive folder, Add a project, Ad set settings.'],
      ['phases', 'Who it waits on', 'A tab per phase, each person and their designs, the counts.']] },
    { id: 'v-adset-aud', area: 'cas', n: 'An ad set’s designs', who: ['design-cas', 'tickets', 'pm', 'view-adsets', 'ct'], f: 'item-cas-aud', pins: [
      ['aud', 'An audience', 'A row per design and look, English and Arabic side by side.'],
      ['send', 'The next step', 'Hands the design on; an arrow when nothing is due.'],
      ['brief', 'The brief', 'As it was filed, then the files and details.']] },
    { id: 'v-post', area: 'ops', n: 'A post’s page', who: ['posts', 'design-ops'], f: 'item-post', pins: [
      ['head', 'The post', 'Name, step, template and pages, due date.'],
      ['now', 'Who it waits on', 'Your buttons, a note if there is one, and the four steps.'],
      ['pages', 'Every page', 'Click a small picture to jump to it.']] },
    { id: 'v-cas', area: 'cas', n: 'The CAS editor', who: ['design-cas'], f: 'cas-design', pins: [
      ['rail', 'On this ad', 'What is on the canvas, in reading order.'],
      ['plates', 'The canvases', 'One row per variant: 1:1, 3:4, 9:16, 1.91:1.'],
      ['comp', 'This component', 'Words, Style and Size of what you picked.'],
      ['layout', 'Layout', 'Copy, Logo, Align, Spacing, Scaling, Scrim.'],
      ['step', 'The step', 'Where it stands and the next move.']] },
    { id: 'v-casv', area: 'cas', n: 'The Video Studio', who: ['design-cas'], f: 'casv', pins: [
      ['steps', 'The four steps', 'Script, Media, Generate, Edit.'],
      ['lib', 'What you can add', 'Media, Audio, Text, Mograph.'],
      ['tl', 'The timeline', 'Text, Mograph, Video, Music and Sound.'],
      ['insp', 'Selected, or Voice & music', 'Settings for what you picked, or the voiceover and the track.'],
      ['send', 'Send to CAS', 'Records both sizes for the ad set.'],
      ['out', 'Export', 'The video, or a single frame.']] },
    { id: 'v-ops', area: 'ops', n: 'The OPS guided run', who: ['posts', 'design-ops'], f: 'ops-guided', pins: [
      ['form', 'The page’s form', 'Sections in a fixed order, each Done or counting what is missing.'],
      ['pages', 'Every page', 'A ring where you are, a red dot where something is missing.'],
      ['step', 'The step', 'Where the post stands and its one button.']] }
  ];

  // SOMETHING NOT WORKING: the guide's troubleshooting, per studio, for the roles it concerns
  var TROUBLE = [
    { area: 'home', who: ['all'], q: 'I signed in but see “Waiting for access”', a: 'The admin hasn’t let you in yet. Add a note saying what you need to do and press **Send to the admin**; keep the page open and it lets you in by itself.' },
    { area: 'home', who: ['all'], q: 'It says “Your sign-in has ended”', a: 'Press **Sign in again** and pick your Provident Google account. You come back to the page you were on.' },
    { area: 'home', who: ['all'], q: 'It says “PDS can’t be reached”', a: 'Check your internet connection. The page tries again by itself; **Try again** asks at once.' },
    { area: 'home', who: ['all'], q: 'Something I expect is not on My work or All work', a: 'Press **Refresh** under the list: the page reads Google Drive about every minute. On a new computer, **Connect Google Drive** first. If it still isn’t there, your role may not open that studio: the admin sets it under Access › Roles.' },
    { area: 'home', who: ['design-cas', 'design-ops', 'posts'], q: 'A project isn’t in Projects', a: 'Only saved projects are listed. Open it and press **Save**.' },
    { area: 'home', who: ['all'], q: 'Signing in on the iPhone app ends on “400. That’s an error”', a: 'Use a code instead of Google’s page: on a computer where you are signed in, your photo › **Sign in a phone**, then **Scan the code** in the app. If that is not in the menu, sign out there and sign in again.' },
    { area: 'home', who: ['all'], q: 'All work stopped picking up changes', a: 'On a campaign’s page, the **Google Drive** strip has **Reconnect**: it gets a new Google session with the same account, then reads everything again.' },
    { area: 'cas', who: ['design-cas'], q: 'Everything downloads as a zip, or there is no Source folder button', a: 'You are in Safari or Firefox. Use Chrome or Edge.' },
    { area: 'cas', who: ['design-cas'], q: 'The top bar is cut off and Share is missing', a: 'Make the window wider: CAS’s top bar needs about 1150 px.' },
    { area: 'cas', who: ['design-cas'], q: 'Old files are still in the export folder', a: 'Exports overwrite but never delete. Remove old files by hand.' },
    { area: 'cas', who: ['design-cas'], q: 'An export went into the wrong design folder', a: 'CAS’s Master is **Variant A**, Variant 2 is **B**, Variant 3 is **C**.' },
    { area: 'cas', who: ['pm', 'tickets'], q: 'The package isn’t ready to download', a: 'Each audience can be downloaded as soon as the designer sends it for review, before the copy approvals. **Download 1 of 2** means one of two is ready so far.' },
    { area: 'cas', who: ['design-cas'], q: 'Generate from the photo or Edit in CASV does nothing', a: 'Both need the Video Studio (CASV) running on the same computer. Start it, then try again.' },
    { area: 'cas', who: ['design-cas', 'design-ops', 'posts'], q: 'Generate is greyed out in Generative fill', a: 'Its helper is set up once per computer: in Terminal, from the PDS folder, run `sh tools/genfill/install.sh`. If a run fails, the editor says why and what to do.' },
    { area: 'cas', who: ['design-cas'], q: 'Design three ads stays grey in Assisted', a: 'It needs a photo, a brief, and its helper on this computer. The line above the button says which is missing and gives the command to run in Terminal, from the PDS folder.' },
    { area: 'cas', who: ['design-cas'], q: 'CASV says its local server is an older copy', a: 'Restart CASV’s server: stop it, then run `python3 tools/video-dev/serve.py` again in the Video Studio folder, and press the button again.' },
    { area: 'cas', who: ['design-cas'], q: 'I pressed Have Claude write it from the photo and nothing came back', a: 'It takes about a minute. If it says Claude is not signed in on this computer, run `python3 tools/video-dev/serve.py --claude-login` in Terminal once, sign in, and press it again.' },
    { area: 'cas', who: ['design-cas'], q: 'The prompt says the settings have changed since', a: 'It was written for another camera move, length or People choice. Press **Have Claude write it again**, or **Back to the studio’s template**; left as it is, it is used as written.' },
    { area: 'ops', who: ['posts', 'design-ops'], q: 'An agent photo keeps its background', a: 'The cut-out service is set up once per computer with `./tools/rembg/install.sh`. Until then, upload a PNG that is already cut out.' },
    { area: 'ops', who: ['posts', 'design-ops', 'design-cas'], q: 'Saved in Photoshop but nothing changed', a: 'Keep the same file name (⌘S). Without the Photoshop helper, save as PNG or JPEG, not PSD.' },
    { area: 'ops', who: ['posts', 'design-ops'], q: 'My post is not on All work', a: 'A post stays off All work until you **Save** it or press a step such as **Send to designer**. A post made with **Just me** is never on All work.' },
    { area: 'ops', who: ['copy-en', 'copy-ar', 'ct'], q: 'A link into OPS took me to the post’s page', a: 'That is on purpose: the content team checks copy on the post’s page, never in the OPS editor.' }
  ];

  window.providentHelpContent = { AREAS: AREAS, ROLES: ROLES, ARTICLES: A, VIEWS: VIEWS, TROUBLE: TROUBLE };
})();
