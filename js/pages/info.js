// Messages, Committee, Rules & Info, and About page renderers — flat editorial layout
import { clear, el, safeMailtoHref } from '../utils.js';
import { icon } from '../icons.js';
import { OFFICIAL_MESSAGES } from '../static-content.js';
import { state, strings } from '../store.js';
import { createResilientImg, infoLine, pageBanner, sectionHeader } from './common.js';

const ui = {
  committeeSearch: '',
  expandedMessages: new Set(),
  expandedAiu: false,
  expandedBhu: false,
};

export function renderMessages(container, rerender) {
  const s = strings();
  const root = el(
    'div',
    { className: 'stack-md' },
    pageBanner({
      title: s.messages_title,
      subtitle: s.messages_banner_sub,
      kicker: s.date_pill,
      image: '/images/img_bhu_hero_banner.webp',
      tone: 'indigo',
      showBack: true,
    }),
    sectionHeader(s.dignitary_messages_heading, '', String(OFFICIAL_MESSAGES.length)),
    el(
      'div',
      { className: 'editorial-list' },
      ...OFFICIAL_MESSAGES.map((msg) => {
        const expanded = ui.expandedMessages.has(msg.id);
        const shown = expanded ? msg.paragraphs : msg.paragraphs.slice(0, 1);
        return el(
          'article',
          { className: 'editorial-row stack-sm' },
          el(
            'div',
            { className: 'row-start' },
            createResilientImg({
              src: msg.photo,
              alt: msg.name,
              className: 'dignitary-photo',
              width: '80',
              height: '96',
              loading: 'lazy',
            }),
            el(
              'div',
              { className: 'flex-1 stack-xs' },
              el('h2', { className: 'card-heading', text: msg.name }),
              el('p', { className: 'muted-text text-sm font-semibold m-0', text: msg.designation }),
              el('p', { className: 'muted-text text-xs m-0', text: msg.organization }),
              msg.contactLines.length > 0
                ? el('p', { className: 'muted-text text-xs m-0', text: msg.contactLines.join(' · ') })
                : null,
            ),
          ),
          el(
            'div',
            { className: 'stack-sm prose-measure' },
            ...shown.map((p) => el('p', { className: 'm-0 leading-relaxed', text: p })),
          ),
          msg.paragraphs.length > 1
            ? el(
                'div',
                {},
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'text-link',
                    'aria-expanded': expanded ? 'true' : 'false',
                    onClick: () => {
                      if (expanded) ui.expandedMessages.delete(msg.id);
                      else ui.expandedMessages.add(msg.id);
                      rerender();
                    },
                  },
                  expanded ? s.show_less : s.read_more,
                ),
              )
            : null,
        );
      }),
    ),
  );
  clear(container);
  container.appendChild(root);
}

export function renderCommittee(container, rerender) {
  const s = strings();
  const comm = state.officialContent?.organisingCommittee || {};
  const devTeam = state.officialContent?.developerTeam || [];
  const q = ui.committeeSearch.trim().toLowerCase();

  const leadership = [
    { roleTitle: 'Patron', member: comm.patron },
    { roleTitle: 'Organising Secretary', member: comm.organisingSecretary },
    { roleTitle: 'Cultural Co-ordinator', member: comm.culturalCoordinator },
    { roleTitle: 'Joint Secretary', member: comm.jointSecretary },
  ].filter((x) => x.member?.name);

  const members = (comm.members || []).filter((m) => !q || `${m.name} ${m.role}`.toLowerCase().includes(q));
  const core = (comm.coreCommittee || []).filter((m) => !q || `${m.name} ${m.department} ${m.responsibility}`.toLowerCase().includes(q));
  const devs = devTeam.filter((d) => !q || `${d.name} ${d.details || ''}`.toLowerCase().includes(q));

  const renderPersonRow = (primary, secondary, tertiary = '', eyebrow = '') =>
    el(
      'div',
      { className: 'editorial-row stack-xs' },
      eyebrow ? el('div', { className: 'text-xs font-bold text-primary', text: eyebrow }) : null,
      el('div', { className: 'font-bold', text: primary }),
      secondary ? el('div', { className: 'text-sm muted-text', text: secondary }) : null,
      tertiary ? el('div', { className: 'text-xs muted-text', text: tertiary }) : null,
    );

  const hasMatches = (!q && leadership.length > 0) || members.length > 0 || core.length > 0 || devs.length > 0;

  const root = el(
    'div',
    { className: 'stack-md' },
    pageBanner({
      title: s.committee_title,
      subtitle: s.committee_banner_sub,
      kicker: s.date_pill,
      image: '/images/img_bhu_hero_banner.webp',
      tone: 'violet',
      showBack: true,
    }),
    el(
      'div',
      { className: 'search-box' },
      el('label', { htmlFor: 'committee-search', className: 'sr-only', text: s.search_committee_label }),
      el('span', { className: 'search-box-icon' }, icon('search', 18)),
      el('input', {
        id: 'committee-search',
        type: 'search',
        className: 'input-field',
        placeholder: s.search_committee_placeholder,
        value: ui.committeeSearch,
        onInput: (e) => {
          ui.committeeSearch = e.target.value;
          rerender();
        },
      }),
    ),
    !hasMatches
      ? el('div', { className: 'empty-state-flat' }, el('p', { className: 'm-0 muted-text', text: s.empty_results }))
      : null,
    !q && leadership.length > 0
      ? el(
          'section',
          { className: 'editorial-section stack-sm' },
          sectionHeader('Key Office Bearers'),
          el(
            'div',
            { className: 'editorial-list-grid' },
            ...leadership.map((l) => renderPersonRow(l.member.name, l.member.role, '', l.roleTitle)),
          ),
        )
      : null,
    members.length > 0
      ? el(
          'section',
          { className: 'editorial-section stack-sm' },
          sectionHeader('Organising Committee Members', '', String(members.length)),
          el('div', { className: 'editorial-list-grid' }, ...members.map((m) => renderPersonRow(m.name, m.role))),
        )
      : null,
    core.length > 0
      ? el(
          'section',
          { className: 'editorial-section stack-sm' },
          sectionHeader('Core Committee', '', String(core.length)),
          el(
            'div',
            { className: 'editorial-list-grid' },
            ...core.map((m) => renderPersonRow(m.name, m.responsibility, m.department)),
          ),
        )
      : null,
    devs.length > 0
      ? el(
          'section',
          { className: 'editorial-section stack-sm' },
          sectionHeader('Developer Team', '', String(devs.length)),
          el('div', { className: 'editorial-list-grid' }, ...devs.map((d) => renderPersonRow(d.name, d.details || ''))),
        )
      : null,
  );
  clear(container);
  container.appendChild(root);
}

export function renderRulesInfo(container) {
  const s = strings();
  const oc = state.officialContent || {};
  const cp = oc.culturalProcession || {};
  const cont = oc.contingent || {};
  const log = oc.logistics || {};
  const safety = oc.safetyAndRules || {};

  const root = el(
    'div',
    { className: 'stack-md' },
    pageBanner({
      title: s.rules_info_title,
      subtitle: s.rules_info_banner_sub,
      kicker: s.date_pill,
      image: '/images/img_theatre_literary_arts.webp',
      tone: 'saffron',
      showBack: true,
    }),
    el(
      'section',
      { className: 'editorial-section stack-sm prose-measure' },
      sectionHeader('Cultural Procession'),
      cp.note ? el('p', { className: 'm-0 font-semibold', text: cp.note }) : null,
      cp.types?.length ? el('ul', { className: 'list-styled' }, ...cp.types.map((t) => el('li', { text: t }))) : null,
      cp.rules?.length ? el('ul', { className: 'list-styled' }, ...cp.rules.map((r) => el('li', { text: r }))) : null,
    ),
    oc.eligibility?.length
      ? el(
          'section',
          { className: 'editorial-section stack-sm prose-measure' },
          sectionHeader('Eligibility Criteria', '', String(oc.eligibility.length)),
          el('ul', { className: 'list-styled' }, ...oc.eligibility.map((e) => el('li', { text: e }))),
        )
      : null,
    el(
      'section',
      { className: 'editorial-section stack-sm prose-measure' },
      sectionHeader('Contingent Rules'),
      cont.maxStrength > 0 ? infoLine('Maximum Contingent Strength', String(cont.maxStrength)) : null,
      infoLine('Composition', cont.composition),
      cont.notes?.length ? el('ul', { className: 'list-styled' }, ...cont.notes.map((n) => el('li', { text: n }))) : null,
    ),
    el(
      'section',
      { className: 'editorial-section stack-sm prose-measure' },
      sectionHeader('Travel, Food & Accommodation'),
      infoLine('Identity Card', log.idCard),
      infoLine('Travel', log.travel),
      infoLine('Food', log.food),
      infoLine('Accommodation', log.accommodation),
      infoLine('Clothing & Essentials', log.clothing),
      infoLine('Photographs', log.photos),
    ),
    el(
      'section',
      { className: 'editorial-section stack-sm prose-measure' },
      sectionHeader('Safety, Medical & Discipline'),
      safety.medical?.length ? el('ul', { className: 'list-styled' }, ...safety.medical.map((m) => el('li', { text: m }))) : null,
      safety.discipline?.length ? el('ul', { className: 'list-styled' }, ...safety.discipline.map((d) => el('li', { text: d }))) : null,
      infoLine('Props & Stage Safety', safety.props),
      infoLine('Disqualification', safety.disqualification),
    ),
    oc.judgmentAndAppeals?.length
      ? el(
          'section',
          { className: 'editorial-section stack-sm prose-measure' },
          sectionHeader('Judgment & Appeals'),
          el('ul', { className: 'list-styled' }, ...oc.judgmentAndAppeals.map((j) => el('li', { text: j }))),
        )
      : null,
    el(
      'section',
      { className: 'editorial-section stack-sm prose-measure' },
      sectionHeader(s.rules_grace_points_heading),
      el(
        'div',
        { className: 'stack-xs' },
        el('div', { className: 'text-xs font-bold text-primary', text: s.rules_grace_heading }),
        el(
          'ul',
          { className: 'list-styled' },
          el('li', { text: s.rules_grace_15 }),
          el('li', { text: s.rules_grace_30 }),
        ),
      ),
      el(
        'div',
        { className: 'stack-xs' },
        el('div', { className: 'text-xs font-bold text-primary', text: s.rules_points_heading }),
        el(
          'ul',
          { className: 'list-styled' },
          el('li', { text: s.rules_points_group }),
          el('li', { text: s.rules_points_solo }),
        ),
      ),
    ),
  );
  clear(container);
  container.appendChild(root);
}

export function renderAbout(container, rerender) {
  const s = strings();
  const oc = state.officialContent || {};
  const fest = oc.festival || {};
  const committees = oc.festCommittees || [];

  const renderExpandable = (text, expanded, toggle) => {
    const blocks = String(text || '').split('\n\n').filter(Boolean);
    const shown = expanded ? blocks : blocks.slice(0, 1);
    return el(
      'div',
      { className: 'stack-sm prose-measure' },
      ...shown.map((b) => el('p', { className: 'm-0 leading-relaxed pre-wrap', text: b })),
      blocks.length > 1
        ? el(
            'div',
            {},
            el('button', { type: 'button', className: 'text-link', 'aria-expanded': expanded ? 'true' : 'false', onClick: toggle }, expanded ? s.show_less : s.read_more),
          )
        : null,
    );
  };

  const root = el(
    'div',
    { className: 'stack-md' },
    pageBanner({
      title: s.about_festival_title,
      subtitle: s.about_banner_sub,
      kicker: s.date_pill,
      image: '/images/img_bhu_hero_banner.webp',
      tone: 'rani',
      showBack: true,
    }),
    el(
      'section',
      { className: 'editorial-section stack-sm prose-measure' },
      sectionHeader(fest.brandName || s.welcome_title),
      fest.brandNameHindi ? el('div', { className: 'font-bold text-primary', text: fest.brandNameHindi }) : null,
      infoLine('Official Title', fest.fullName),
      infoLine('Dates', fest.dates?.display),
      infoLine('Host University', fest.host),
      infoLine('Organiser', fest.organiser),
      infoLine('Contact Email', fest.contactEmail),
      fest.contactEmail
        ? el(
            'div',
            { className: 'mt-sm' },
            el(
              'a',
              { href: safeMailtoHref(fest.contactEmail, fest.brandName || s.welcome_title), className: 'btn btn-outline btn-sm' },
              icon('mail', 15),
              fest.contactEmail,
            ),
          )
        : null,
    ),
    oc.about?.aiu
      ? el(
          'section',
          { className: 'editorial-section stack-sm' },
          sectionHeader('Association of Indian Universities (AIU)'),
          renderExpandable(oc.about.aiu, ui.expandedAiu, () => {
            ui.expandedAiu = !ui.expandedAiu;
            rerender();
          }),
        )
      : null,
    oc.about?.bhu
      ? el(
          'section',
          { className: 'editorial-section stack-sm' },
          sectionHeader('Banaras Hindu University (BHU)'),
          renderExpandable(oc.about.bhu, ui.expandedBhu, () => {
            ui.expandedBhu = !ui.expandedBhu;
            rerender();
          }),
        )
      : null,
    committees.length > 0
      ? el(
          'section',
          { className: 'editorial-section stack-sm' },
          sectionHeader('Festival Committees', '', String(committees.length)),
          el(
            'div',
            { className: 'editorial-list' },
            ...committees.map((c) =>
              el(
                'details',
                {
                  className: 'accordion-item',
                  name: 'festival-committees',
                  onToggle: (e) => {
                    const current = e.currentTarget;
                    if (!current.open || !current.parentElement) return;
                    current.parentElement.querySelectorAll('details[open]').forEach((other) => {
                      if (other !== current) other.open = false;
                    });
                  },
                },
                el('summary', { className: 'accordion-summary' }, el('span', { text: c.name }), icon('chevronRight', 16)),
                el(
                  'div',
                  { className: 'accordion-body stack-xs' },
                  infoLine('Chairperson', c.chairperson),
                  infoLine('Co-chairperson', c.coChairperson),
                  c.members?.length
                    ? el('ul', { className: 'list-styled prose-measure' }, ...c.members.map((m) => el('li', { text: m })))
                    : null,
                ),
              ),
            ),
          ),
        )
      : null,
  );
  clear(container);
  container.appendChild(root);
}
