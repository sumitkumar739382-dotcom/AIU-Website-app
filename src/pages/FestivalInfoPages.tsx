import React, { useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  FileText,
  Gavel,
  HeartPulse,
  Hotel,
  IdCard,
  Info,
  Landmark,
  Mail,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useFest } from '../context/FestContext';
import { officialContent } from '../lib/officialContent';
import { safeHttpsUrl } from '../lib/urlSafety';
import { PageTopBar, SectionHeader } from '../components/CommonUI';

function InfoLine({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)' }}>{label}</div>
      <div style={{ fontSize: '0.94rem', lineHeight: 1.45 }}>{value}</div>
    </div>
  );
}

export const CommitteePage: React.FC = () => {
  const { strings } = useFest();
  const [search, setSearch] = useState('');
  const comm = officialContent.organisingCommittee;
  const q = search.trim().toLowerCase();

  const leadership = [
    { roleTitle: 'Patron', member: comm.patron },
    { roleTitle: 'Organising Secretary', member: comm.organisingSecretary },
    { roleTitle: 'Cultural Co-ordinator', member: comm.culturalCoordinator },
    { roleTitle: 'Joint Secretary', member: comm.jointSecretary },
  ].filter((x) => x.member.name);

  const filteredCore = useMemo(
    () =>
      !q
        ? comm.coreCommittee
        : comm.coreCommittee.filter(
            (m) =>
              m.name.toLowerCase().includes(q) ||
              m.department.toLowerCase().includes(q) ||
              m.responsibility.toLowerCase().includes(q),
          ),
    [comm.coreCommittee, q],
  );

  const filteredMembers = useMemo(
    () =>
      !q
        ? comm.members
        : comm.members.filter((m) => m.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q)),
    [comm.members, q],
  );

  return (
    <div className="stack-md">
      <PageTopBar title={strings.committee_title} />

      <div className="search-box">
        <Search size={18} className="search-box-icon" />
        <input
          type="search"
          className="input-field"
          placeholder="Search committee member, role, or department"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {!q && leadership.length > 0 && (
        <section className="stack-sm">
          <SectionHeader title="Key Office Bearers" icon={<IdCard size={18} />} />
          <div className="grid-2">
            {leadership.map((item) => (
              <div key={item.roleTitle} className="fest-card fest-card-primary fest-card-pad">
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)' }}>{item.roleTitle}</div>
                <div style={{ fontWeight: 700, fontSize: '1.04rem', marginTop: 2 }}>{item.member.name}</div>
                <div className="muted-text" style={{ fontSize: '0.84rem', marginTop: 2 }}>{item.member.role}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {filteredMembers.length > 0 && (
        <section className="stack-sm">
          <SectionHeader
            title="Organising Committee Members"
            icon={<Users size={18} />}
            trailing={`${filteredMembers.length}`}
          />
          <div className="grid-2">
            {filteredMembers.map((m) => (
              <div key={`${m.name}-${m.role}`} className="fest-card fest-card-pad">
                <div style={{ fontWeight: 700 }}>{m.name}</div>
                <div className="muted-text" style={{ fontSize: '0.84rem' }}>{m.role}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {filteredCore.length > 0 && (
        <section className="stack-sm">
          <SectionHeader title="Core Committee" icon={<Users size={18} />} trailing={`${filteredCore.length}`} />
          <div className="grid-2">
            {filteredCore.map((m) => (
              <div key={`${m.name}-${m.responsibility}`} className="fest-card fest-card-pad">
                <div style={{ fontWeight: 700 }}>{m.name}</div>
                <div style={{ color: 'var(--primary)', fontSize: '0.9rem', fontWeight: 600 }}>{m.responsibility}</div>
                <div className="muted-text" style={{ fontSize: '0.82rem' }}>{m.department}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {(officialContent.developerTeam || []).length > 0 && (
        <section className="stack-sm">
          <SectionHeader
            title="Developer Team"
            icon={<Code2 size={18} />}
            trailing={`${(officialContent.developerTeam || []).filter((d) => !q || `${d.name} ${d.details || ''}`.toLowerCase().includes(q)).length}`}
          />
          <div className="grid-2">
            {(officialContent.developerTeam || [])
              .filter((d) => !q || `${d.name} ${d.details || ''}`.toLowerCase().includes(q))
              .map((d) => (
                <div key={d.name} className="fest-card fest-card-secondary fest-card-pad">
                  <div style={{ fontWeight: 700 }}>{d.name}</div>
                  {d.details ? (
                    <div className="muted-text" style={{ fontSize: '0.84rem' }}>{d.details}</div>
                  ) : null}
                </div>
              ))}
          </div>
        </section>
      )}
    </div>
  );
};

export const RegistrationPage: React.FC = () => {
  const { strings, showMessage } = useFest();
  const reg = officialContent.registration;
  const pay = reg.payment;

  const copyAccountDetails = () => {
    const text = [
      `Account Name: ${pay.accountName}`,
      `Bank: ${pay.bank}, ${pay.branch}`,
      `Account Number: ${pay.accountNumber}`,
      `IFSC: ${pay.ifsc}`,
      `MICR: ${pay.micr}`,
      `Mode: ${pay.mode}`,
    ].join('\n');
    navigator.clipboard
      ?.writeText(text)
      .then(() => showMessage(strings.copied_to_clipboard))
      .catch(() => showMessage(strings.copied_to_clipboard));
  };

  return (
    <div className="stack-md">
      <PageTopBar title={strings.registration_title} />

      <div className="fest-card fest-card-primary fest-card-pad stack-sm">
        <SectionHeader title="Deadlines & Fees" icon={<Calendar size={18} />} />
        <InfoLine label="Provisional Registration Deadline" value={reg.provisionalDeadline} />
        <InfoLine label="Detailed Entry Deadline" value={reg.detailedEntryDeadline} />
        <InfoLine label="Festival Dates" value={officialContent.festival.dates.display} />
        <div className="divider" />
        <InfoLine label="Registration Fee" value={`Rs ${reg.feePerIndividualINR} per individual (${reg.feeAppliesTo})`} />
        <InfoLine label="Caution Deposit" value={`Rs ${reg.cautionDepositINR} (${reg.cautionDepositNote})`} />
      </div>

      <div className="grid-2">
        <a
          href={safeHttpsUrl(officialContent.festival.registrationPortal)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary btn-full"
        >
          <ExternalLink size={16} />
          {strings.open_portal}
        </a>
        <a
          href={safeHttpsUrl(officialContent.festival.registrationManual)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-outline btn-full"
        >
          <FileText size={16} />
          {strings.open_manual}
        </a>
      </div>

      <div className="fest-card fest-card-pad stack-sm">
        <SectionHeader title="Bank Payment Details" icon={<Landmark size={18} />} />
        <InfoLine label="Payment Mode" value={pay.mode} />
        <InfoLine label="Bank" value={pay.bank} />
        <InfoLine label="Branch" value={pay.branch} />
        <InfoLine label="Account Name" value={pay.accountName} />
        <InfoLine label="Account Number" value={pay.accountNumber} />
        <InfoLine label="IFSC" value={pay.ifsc} />
        <InfoLine label="MICR" value={pay.micr} />
        <button type="button" className="btn btn-outline btn-full" onClick={copyAccountDetails}>
          <Copy size={16} />
          {strings.copy_details}
        </button>
      </div>

      {reg.steps.length > 0 && (
        <div className="fest-card fest-card-pad stack-sm">
          <SectionHeader title="Registration Steps" icon={<Wallet size={18} />} trailing={`${reg.steps.length}`} />
          <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8 }}>
            {reg.steps.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ol>
        </div>
      )}

      {reg.checklist.length > 0 && (
        <div className="fest-card fest-card-pad stack-sm">
          <SectionHeader title="Reporting Checklist" icon={<CheckCircle2 size={18} />} trailing={`${reg.checklist.length}`} />
          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>
            {reg.checklist.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export const RulesInfoPage: React.FC = () => {
  const { strings } = useFest();
  const cp = officialContent.culturalProcession;
  const cont = officialContent.contingent;
  const log = officialContent.logistics;
  const safety = officialContent.safetyAndRules;

  return (
    <div className="stack-md">
      <PageTopBar title={strings.rules_info_title} />

      <div className="fest-card fest-card-pad stack-sm">
        <SectionHeader title="Cultural Procession" icon={<Users size={18} />} />
        {cp.note && <p style={{ margin: 0, fontWeight: 600 }}>{cp.note}</p>}
        {cp.types.length > 0 && (
          <>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--primary)' }}>Participation Types</div>
            <ul style={{ margin: 0, paddingLeft: 20 }}>{cp.types.map((t) => <li key={t}>{t}</li>)}</ul>
          </>
        )}
        {cp.rules.length > 0 && (
          <>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--primary)' }}>Procession Rules</div>
            <ul style={{ margin: 0, paddingLeft: 20 }}>{cp.rules.map((r) => <li key={r}>{r}</li>)}</ul>
          </>
        )}
      </div>

      {officialContent.eligibility.length > 0 && (
        <div className="fest-card fest-card-pad stack-sm">
          <SectionHeader
            title="Eligibility Criteria"
            icon={<ShieldCheck size={18} />}
            trailing={`${officialContent.eligibility.length}`}
          />
          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>
            {officialContent.eligibility.map((e, idx) => (
              <li key={idx}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="fest-card fest-card-pad stack-sm">
        <SectionHeader title="Contingent Rules" icon={<Users size={18} />} />
        {cont.maxStrength > 0 && <InfoLine label="Maximum Contingent Strength" value={`${cont.maxStrength}`} />}
        <InfoLine label="Composition" value={cont.composition} />
        <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 4 }}>
          {cont.notes.map((n, idx) => (
            <li key={idx}>{n}</li>
          ))}
        </ul>
      </div>

      <div className="fest-card fest-card-pad stack-sm">
        <SectionHeader title="Travel, Food & Accommodation" icon={<Hotel size={18} />} />
        <InfoLine label="Identity Card" value={log.idCard} />
        <InfoLine label="Travel" value={log.travel} />
        <InfoLine label="Food" value={log.food} />
        <InfoLine label="Accommodation" value={log.accommodation} />
        <InfoLine label="Clothing & Essentials" value={log.clothing} />
        <InfoLine label="Photographs" value={log.photos} />
      </div>

      <div className="fest-card fest-card-pad stack-sm">
        <SectionHeader title="Safety, Medical & Discipline" icon={<HeartPulse size={18} />} />
        {safety.medical.length > 0 && (
          <>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--primary)' }}>Medical & Emergency Support</div>
            <ul style={{ margin: 0, paddingLeft: 20 }}>{safety.medical.map((m) => <li key={m}>{m}</li>)}</ul>
          </>
        )}
        {safety.discipline.length > 0 && (
          <>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--alert-crimson)' }}>Code of Conduct & Discipline</div>
            <ul style={{ margin: 0, paddingLeft: 20 }}>{safety.discipline.map((d) => <li key={d}>{d}</li>)}</ul>
          </>
        )}
        <InfoLine label="Props & Stage Safety" value={safety.props} />
        <InfoLine label="Disqualification" value={safety.disqualification} />
        <InfoLine label="New Items" value={safety.newItems} />
      </div>

      {officialContent.judgmentAndAppeals.length > 0 && (
        <div className="fest-card fest-card-pad stack-sm">
          <SectionHeader title="Judgment & Appeals" icon={<Gavel size={18} />} />
          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>
            {officialContent.judgmentAndAppeals.map((j, idx) => (
              <li key={idx}>{j}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export const AboutFestivalPage: React.FC = () => {
  const { strings } = useFest();
  const fest = officialContent.festival;
  const committees = officialContent.festCommittees || [];
  const [openCommittee, setOpenCommittee] = useState<string | null>(null);
  const [expandedAiu, setExpandedAiu] = useState(false);
  const [expandedBhu, setExpandedBhu] = useState(false);

  const renderExpandableAbout = (text: string, expanded: boolean, onToggle: () => void) => {
    const blocks = text.split('\n\n').filter(Boolean);
    const shown = expanded ? blocks : blocks.slice(0, 1);
    return (
      <div className="stack-sm">
        {shown.map((block, idx) => {
          const newlineIdx = block.indexOf('\n');
          const hasSubheading =
            newlineIdx > 0 &&
            (block.startsWith('The Campus\n') || block.startsWith('Specific Achievements/Recognition\n'));
          if (hasSubheading) {
            const heading = block.slice(0, newlineIdx);
            const body = block.slice(newlineIdx + 1);
            return (
              <div key={idx} className="stack-xs">
                <h4 style={{ margin: 0, color: 'var(--primary)', fontWeight: 700, fontSize: '0.96rem' }}>
                  {heading}
                </h4>
                <p style={{ margin: 0, lineHeight: 1.55 }}>{body}</p>
              </div>
            );
          }
          return (
            <p key={idx} style={{ margin: 0, lineHeight: 1.55 }}>
              {block}
            </p>
          );
        })}
        {blocks.length > 1 && (
          <div>
            <button type="button" className="btn btn-outline" onClick={onToggle}>
              {expanded ? 'Show less' : 'Read more'}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="stack-md">
      <PageTopBar title={strings.about_festival_title} />

      <div className="fest-card fest-card-primary fest-card-pad stack-sm">
        <SectionHeader title={fest.brandName || strings.welcome_title} icon={<Info size={18} />} />
        {fest.brandNameHindi && (
          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--primary)' }}>{fest.brandNameHindi}</div>
        )}
        <InfoLine label="Official Title" value={fest.fullName} />
        <InfoLine label="Dates" value={fest.dates.display} />
        <InfoLine label="Host University" value={fest.host} />
        <InfoLine label="Organiser" value={fest.organiser} />
        <InfoLine label="Contact Email" value={fest.contactEmail} />
        {fest.contactEmail && (
          <a
            href={`mailto:${fest.contactEmail}?subject=${encodeURIComponent(fest.brandName)}`}
            className="btn btn-primary btn-full"
          >
            <Mail size={16} />
            Email {fest.contactEmail}
          </a>
        )}
      </div>

      {officialContent.about.aiu && (
        <div className="fest-card fest-card-pad stack-sm">
          <SectionHeader title="Association of Indian Universities (AIU)" icon={<Building2 size={18} />} />
          {renderExpandableAbout(officialContent.about.aiu, expandedAiu, () => setExpandedAiu((v) => !v))}
        </div>
      )}

      {officialContent.about.bhu && (
        <div className="fest-card fest-card-pad stack-sm">
          <SectionHeader title="Banaras Hindu University (BHU)" icon={<Building2 size={18} />} />
          {renderExpandableAbout(officialContent.about.bhu, expandedBhu, () => setExpandedBhu((v) => !v))}
        </div>
      )}

      {committees.length > 0 && (
        <div className="fest-card fest-card-pad stack-sm">
          <SectionHeader title="Festival Committees" icon={<Users size={18} />} trailing={String(committees.length)} />
          <div className="stack-xs">
            {committees.map((committee) => {
              const isOpen = openCommittee === committee.name;
              return (
                <div
                  key={committee.name}
                  style={{
                    border: '1px solid var(--outline-variant, #e2d5c3)',
                    borderRadius: 10,
                    overflow: 'hidden',
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenCommittee(isOpen ? null : committee.name)}
                    className="row-between"
                    style={{
                      width: '100%',
                      background: isOpen ? 'var(--surface-variant, #f5ede0)' : 'transparent',
                      border: 'none',
                      padding: '12px 14px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      color: 'inherit',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                    }}
                  >
                    <span style={{ paddingRight: 10 }}>{committee.name}</span>
                    {isOpen ? <ChevronUp size={18} style={{ flexShrink: 0 }} /> : <ChevronDown size={18} style={{ flexShrink: 0 }} />}
                  </button>
                  {isOpen && (
                    <div
                      className="stack-xs"
                      style={{
                        padding: '10px 14px 12px',
                        borderTop: '1px solid var(--outline-variant, #e2d5c3)',
                      }}
                    >
                      <InfoLine label="Chairperson" value={committee.chairperson} />
                      <InfoLine label="Co-chairperson" value={committee.coChairperson} />
                      {committee.members.length > 0 && (
                        <div>
                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)', marginBottom: 4 }}>
                            Members
                          </div>
                          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 3 }}>
                            {committee.members.map((memberName) => (
                              <li key={memberName} style={{ fontSize: '0.92rem' }}>
                                {memberName}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(officialContent.developerTeam || []).length > 0 && (
        <div className="fest-card fest-card-pad stack-sm">
          <SectionHeader title="Developer Team" icon={<Code2 size={18} />} />
          <div className="grid-2">
            {(officialContent.developerTeam || []).map((d) => (
              <div key={d.name}>
                <div style={{ fontWeight: 700 }}>{d.name}</div>
                {d.details ? (
                  <div className="muted-text" style={{ fontSize: '0.84rem' }}>{d.details}</div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
