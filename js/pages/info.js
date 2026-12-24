// Messages, Committee, Rules & Info, and About page renderers
import { clear, el, safeMailtoHref } from '../utils.js';
import { icon } from '../icons.js';
import { OFFICIAL_MESSAGES } from '../static-content.js';
import { state, strings } from '../store.js';
import { infoLine, pageTopBar, sectionHeader } from './common.js';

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
    pageTopBar(s.messages_title),
    sectionHeader('Messages from Dignitaries', 'message', `${OFFICIAL_MESSAGES.length}`),
    ...OFFICIAL_MESSAGES.map((msg) => {
      const expanded = ui.expandedMessages.has(msg.id);
      const shown = expanded ? msg.paragraphs : msg.paragraphs.slice(0, 1);
      return el(
        'article',
        { className: 'fest-card fest-card-pad stack-sm' },
        el(
          'div',
          { className: 'row-start' },
          el('img', {
            src: msg.photo,
            alt: msg.name,
            className: 'dignitary-photo',
            width: '80',
            height: '96',
            loading: 'lazy',
          }),
          el(
            'div',
            { className: 'flex-1' },
            el('h2', { className: 'card-heading', text: msg.name }),
            el('p', { className: 'muted-text text-sm font-semibold m-0', text: msg.designation }),
            el('p', { className: 'muted-text text-xs m-0', text: msg.organization }),
            msg.contactLines.length > 0
              ? el('p', { className: 'muted-text text-xs m-0', text: msg.contactLines.join(' • ') })
              : null,
          ),
        ),
        el(
          'div',
          { className: 'stack-sm' },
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
                  className: 'btn btn-outline btn-sm',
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

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.committee_title),
    el(
      'div',
      { className: 'search-box' },
      el('label', { htmlFor: 'committee-search', className: 'sr-only', text: 'Search committee' }),
      el('span', { className: 'search-box-icon' }, icon('search', 18)),
      el('input', {
        id: 'committee-search',
        type: 'search',
        className: 'input-field',
        placeholder: 'Search committee member, role, or department',
        value: ui.committeeSearch,
        onInput: (e) => {
          ui.committeeSearch = e.target.value;
          rerender();
        },
      }),
    ),
    !q && leadership.length > 0
      ? el(
          'section',
          { className: 'stack-sm' },
          sectionHeader('Key Office Bearers', 'users'),
          el(
            'div',
            { className: 'grid-2' },
            ...leadership.map((l) =>
              el(
                'div',
                { className: 'fest-card fest-card-primary fest-card-pad' },
                el('div', { className: 'text-xs font-bold text-primary', text: l.roleTitle }),
                el('div', { className: 'font-bold', text: l.member.name }),
                el('div', { className: 'text-sm muted-text', text: l.member.role }),
              ),
            ),
          ),
        )
      : null,
    members.length > 0
      ? el(
          'section',
          { className: 'stack-sm' },
          sectionHeader('Organising Committee Members', 'users', String(members.length)),
          el(
            'div',
            { className: 'grid-2' },
            ...members.map((m) =>
              el('div', { className: 'fest-card fest-card-pad' }, el('div', { className: 'font-bold', text: m.name }), el('div', { className: 'text-sm muted-text', text: m.role })),
            ),
          ),
        )
      : null,
    core.length > 0
      ? el(
          'section',
          { className: 'stack-sm' },
          sectionHeader('Core Committee', 'users', String(core.length)),
          el(
            'div',
            { className: 'grid-2' },
            ...core.map((m) =>
              el(
                'div',
                { className: 'fest-card fest-card-pad' },
                el('div', { className: 'font-bold', text: m.name }),
                el('div', { className: 'text-sm font-semibold text-primary', text: m.responsibility }),
                el('div', { className: 'text-xs muted-text', text: m.department }),
              ),
            ),
          ),
        )
      : null,
    devs.length > 0
      ? el(
          'section',
          { className: 'stack-sm' },
          sectionHeader('Developer Team', 'users', String(devs.length)),
          el(
            'div',
            { className: 'grid-2' },
            ...devs.map((d) =>
              el(
                'div',
                { className: 'fest-card fest-card-secondary fest-card-pad' },
                el('div', { className: 'font-bold', text: d.name }),
                d.details ? el('div', { className: 'text-sm muted-text', text: d.details }) : null,
              ),
            ),
          ),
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
    pageTopBar(s.rules_info_title),
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader('Cultural Procession', 'users'),
      cp.note ? el('p', { className: 'm-0 font-semibold', text: cp.note }) : null,
      cp.types?.length ? el('ul', { className: 'list-styled' }, ...cp.types.map((t) => el('li', { text: t }))) : null,
      cp.rules?.length ? el('ul', { className: 'list-styled' }, ...cp.rules.map((r) => el('li', { text: r }))) : null,
    ),
    oc.eligibility?.length
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader('Eligibility Criteria', 'shield', String(oc.eligibility.length)),
          el('ul', { className: 'list-styled' }, ...oc.eligibility.map((e) => el('li', { text: e }))),
        )
      : null,
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader('Contingent Rules', 'users'),
      cont.maxStrength > 0 ? infoLine('Maximum Contingent Strength', String(cont.maxStrength)) : null,
      infoLine('Composition', cont.composition),
      cont.notes?.length ? el('ul', { className: 'list-styled' }, ...cont.notes.map((n) => el('li', { text: n }))) : null,
    ),
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader('Travel, Food & Accommodation', 'building'),
      infoLine('Identity Card', log.idCard),
      infoLine('Travel', log.travel),
      infoLine('Food', log.food),
      infoLine('Accommodation', log.accommodation),
      infoLine('Clothing & Essentials', log.clothing),
      infoLine('Photographs', log.photos),
    ),
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader('Safety, Medical & Discipline', 'alert'),
      safety.medical?.length ? el('ul', { className: 'list-styled' }, ...safety.medical.map((m) => el('li', { text: m }))) : null,
      safety.discipline?.length ? el('ul', { className: 'list-styled' }, ...safety.discipline.map((d) => el('li', { text: d }))) : null,
      infoLine('Props & Stage Safety', safety.props),
      infoLine('Disqualification', safety.disqualification),
    ),
    oc.judgmentAndAppeals?.length
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader('Judgment & Appeals', 'gavel'),
          el('ul', { className: 'list-styled' }, ...oc.judgmentAndAppeals.map((j) => el('li', { text: j }))),
        )
      : null,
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
      { className: 'stack-sm' },
      ...shown.map((b) => el('p', { className: 'm-0 leading-relaxed pre-wrap', text: b })),
      blocks.length > 1
        ? el(
            'div',
            {},
            el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: toggle }, expanded ? s.show_less : s.read_more),
          )
        : null,
    );
  };

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.about_festival_title),
    el(
      'section',
      { className: 'fest-card fest-card-primary fest-card-pad stack-sm' },
      sectionHeader(fest.brandName || s.welcome_title, 'info'),
      fest.brandNameHindi ? el('div', { className: 'font-bold text-primary', text: fest.brandNameHindi }) : null,
      infoLine('Official Title', fest.fullName),
      infoLine('Dates', fest.dates?.display),
      infoLine('Host University', fest.host),
      infoLine('Organiser', fest.organiser),
      infoLine('Contact Email', fest.contactEmail),
      fest.contactEmail
        ? el(
            'a',
            { href: safeMailtoHref(fest.contactEmail, fest.brandName || s.welcome_title), className: 'btn btn-primary btn-full' },
            icon('mail', 16),
            `Email ${fest.contactEmail}`,
          )
        : null,
    ),
    oc.about?.aiu
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader('Association of Indian Universities (AIU)', 'building'),
          renderExpandable(oc.about.aiu, ui.expandedAiu, () => {
            ui.expandedAiu = !ui.expandedAiu;
            rerender();
          }),
        )
      : null,
    oc.about?.bhu
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader('Banaras Hindu University (BHU)', 'building'),
          renderExpandable(oc.about.bhu, ui.expandedBhu, () => {
            ui.expandedBhu = !ui.expandedBhu;
            rerender();
          }),
        )
      : null,
    committees.length > 0
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader('Festival Committees', 'users', String(committees.length)),
          ...committees.map((c) =>
            el(
              'details',
              { className: 'accordion-item' },
              el('summary', { className: 'accordion-summary' }, el('span', { text: c.name }), icon('chevronRight', 16)),
              el(
                'div',
                { className: 'accordion-body stack-xs' },
                infoLine('Chairperson', c.chairperson),
                infoLine('Co-chairperson', c.coChairperson),
                c.members?.length
                  ? el('ul', { className: 'list-styled' }, ...c.members.map((m) => el('li', { text: m })))
                  : null,
              ),
            ),
          ),
        )
      : null,
  );
  clear(container);
  container.appendChild(root);
}
