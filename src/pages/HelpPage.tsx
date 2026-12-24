import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookmarkCheck,
  CheckCircle2,
  Gavel,
  IdCard,
  Info,
  Mail,
  Phone,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useFest } from '../context/FestContext';
import { officialContent } from '../lib/officialContent';
import { SectionHeader, StateContainer } from '../components/CommonUI';

export const HelpPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    prefs,
    strings,
    emergencyContactsState,
    contingentsState,
    staffSession,
    setMyContingent,
  } = useFest();
  const [search, setSearch] = useState('');

  const filteredContingents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contingentsState.data;
    return contingentsState.data.filter(
      (c) =>
        c.universityName.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q),
    );
  }, [contingentsState.data, search]);

  return (
    <div className="stack-md">
      {/* My Schedule & Settings Banner */}
      <div
        className="fest-card fest-card-clickable fest-card-primary fest-card-pad row-between"
        onClick={() => navigate('/settings')}
      >
        <div className="row-center">
          <BookmarkCheck size={22} style={{ color: 'var(--primary)' }} />
          <div>
            <div style={{ fontWeight: 700 }}>{strings.settings_title}</div>
            <div className="muted-text" style={{ fontSize: '0.84rem' }}>{strings.tile_settings_sub}</div>
          </div>
        </div>
        <Settings size={20} style={{ color: 'var(--primary)' }} />
      </div>

      {/* Festival Guides */}
      <div className="grid-2">
        <button type="button" className="btn btn-outline btn-full" onClick={() => navigate('/committee')}>
          <IdCard size={16} />
          {strings.tile_committee}
        </button>
        <button type="button" className="btn btn-outline btn-full" onClick={() => navigate('/rules-info')}>
          <Gavel size={16} />
          {strings.tile_rules_info}
        </button>
        <button type="button" className="btn btn-outline btn-full" onClick={() => navigate('/about')}>
          <Info size={16} />
          {strings.tile_about}
        </button>
      </div>

      {/* Official Festival Contacts */}
      <SectionHeader
        title={strings.emergency_contacts_title}
        icon={<ShieldAlert size={18} style={{ color: 'var(--alert-crimson)' }} />}
      />

      {officialContent.contacts.length > 0 ? (
        <div className="stack-sm">
          {officialContent.contacts.map((c) => (
            <div
              key={c.name}
              className="fest-card fest-card-pad row-between"
              style={{ borderColor: 'color-mix(in srgb, var(--alert-crimson) 35%, transparent)' }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{c.name}</div>
                <div className="muted-text" style={{ fontSize: '0.84rem' }}>{c.role}</div>
                {c.phone ? (
                  <div style={{ color: 'var(--alert-crimson)', fontWeight: 600, marginTop: 2 }}>{c.phone}</div>
                ) : c.email ? (
                  <div style={{ color: 'var(--primary)', fontWeight: 600, marginTop: 2 }}>{c.email}</div>
                ) : null}
              </div>
              {c.phone ? (
                <a href={`tel:${c.phone.replace(/[^0-9+]/g, '')}`} className="btn btn-danger">
                  <Phone size={15} />
                  {strings.call_now}
                </a>
              ) : c.email ? (
                <a
                  href={`mailto:${c.email}?subject=${encodeURIComponent(officialContent.festival.brandName)}`}
                  className="btn btn-outline"
                >
                  <Mail size={15} />
                  {strings.email_now}
                </a>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <StateContainer state={emergencyContactsState} emptyMessage={strings.to_be_announced}>
          {(contacts) => (
            <div className="stack-sm">
              {contacts.map((c) => (
                <div
                  key={c.id}
                  className="fest-card fest-card-pad row-between"
                  style={{ borderColor: 'color-mix(in srgb, var(--alert-crimson) 35%, transparent)' }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{c.label}</div>
                    <div style={{ color: 'var(--alert-crimson)', fontWeight: 600 }}>{c.phone}</div>
                  </div>
                  <a href={`tel:${c.phone.replace(/[^0-9+]/g, '')}`} className="btn btn-danger">
                    <Phone size={15} />
                    {strings.call_now}
                  </a>
                </div>
              ))}
            </div>
          )}
        </StateContainer>
      )}

      {/* BHU Emergency Contact Numbers */}
      <section className="fest-card fest-card-alert fest-card-pad stack-sm">
        <SectionHeader
          title="BHU Emergency Contact Numbers"
          icon={<Phone size={18} style={{ color: 'var(--alert-crimson)' }} />}
        />
        <div className="stack-sm">
          {[
            {
              title: '1. Chief Proctor Office, BHU',
              phones: ['0542 2369 134', '0542 2369 242', '+91 88872 55334'],
            },
            {
              title: '2. B.H.U. Control Room',
              phones: ['0542 2369 242'],
            },
            {
              title: '3. S.S.H. Emergency Ward',
              phones: ['0542 2309 308', '0542 2309 309'],
            },
            {
              title: '4. Ambulance BHU',
              phones: ['0542 2369 088', '0542 2369 033'],
            },
          ].map((group) => (
            <div key={group.title} className="fest-card fest-card-pad stack-xs">
              <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{group.title}</div>
              <div className="chip-row">
                {group.phones.map((num) => (
                  <a
                    key={`${group.title}-${num}`}
                    href={`tel:${num.replace(/[^0-9+]/g, '')}`}
                    className="btn btn-danger"
                    style={{ fontSize: '0.84rem', padding: '6px 12px' }}
                  >
                    <Phone size={14} />
                    {num}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Contingent Rules */}
      {false && officialContent.contingent.maxStrength > 0 && (
        <div className="fest-card fest-card-secondary fest-card-pad stack-sm">
          <div style={{ fontWeight: 700 }}>Max Contingent Strength: {officialContent.contingent.maxStrength}</div>
          <div style={{ fontSize: '0.88rem' }}>{officialContent.contingent.composition}</div>
          {officialContent.contingent.notes.map((n, idx) => (
            <div key={idx} className="muted-text" style={{ fontSize: '0.84rem' }}>
              • {n}
            </div>
          ))}
        </div>
      )}

      {/* Contingents Directory */}
      {false && officialContent.contingent.maxStrength > 0 && (
        <>
      <div className="search-box">
        <Search size={18} className="search-box-icon" />
        <input
          type="search"
          className="input-field"
          placeholder={strings.search_contingents}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <StateContainer state={contingentsState} emptyMessage={strings.contingents_empty_placeholder}>
        {() =>
          filteredContingents.length === 0 ? (
            <div className="fest-card fest-card-muted fest-card-pad" style={{ textAlign: 'center', padding: 24 }}>
              <p className="muted-text" style={{ margin: 0 }}>{strings.empty_results}</p>
            </div>
          ) : (
            <div className="stack-sm">
              {filteredContingents.map((c) => {
                const isSelected = c.id === prefs.myContingentId;
                return (
                  <div
                    key={c.id}
                    className="fest-card fest-card-pad stack-sm"
                    style={isSelected ? { borderColor: 'var(--primary)' } : undefined}
                  >
                    <div className="row-between">
                      <div style={{ fontWeight: 700 }}>{c.universityName}</div>
                      <span className="pill pill-secondary">{c.state}</span>
                    </div>
                    <div className="muted-text" style={{ fontSize: '0.85rem' }}>{c.contactPerson}</div>
                    <div>
                      {isSelected ? (
                        <span className="row-center" style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.9rem' }}>
                          <CheckCircle2 size={17} />
                          {strings.my_contingent_active}
                        </span>
                      ) : (
                        <button type="button" className="btn btn-outline" onClick={() => setMyContingent(c.id)}>
                          {strings.set_my_contingent}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        }
      </StateContainer>
        </>
      )}

      {/* Discreet Staff Login / Admin Link */}
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 8 }}>
        {staffSession.kind === 'authenticated' ? (
          <button type="button" className="btn btn-ghost" onClick={() => navigate('/admin')}>
            <ShieldCheck size={17} />
            {strings.tile_admin} ({staffSession.role})
          </button>
        ) : (
          <button type="button" className="btn btn-ghost muted-text" onClick={() => navigate('/staff-login')}>
            {strings.staff_login_link}
          </button>
        )}
      </div>
    </div>
  );
};
