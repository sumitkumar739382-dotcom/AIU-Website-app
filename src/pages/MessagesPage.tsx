import React, { useState } from 'react';
import { MessageSquareQuote, User } from 'lucide-react';
import { PageTopBar, SectionHeader } from '../components/CommonUI';
import { OFFICIAL_MESSAGES } from '../data/official_messages';

export const MessagesPage: React.FC = () => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="stack-md">
      <PageTopBar title="Official Messages" />
      <SectionHeader
        title="Messages from Dignitaries"
        icon={<MessageSquareQuote size={18} />}
        trailing={`${OFFICIAL_MESSAGES.length} messages`}
      />

      <div className="stack-md">
        {OFFICIAL_MESSAGES.map((msg) => (
          <article key={msg.id} className="fest-card fest-card-pad stack-sm">
            <div className="row-center" style={{ gap: 14, alignItems: 'flex-start' }}>
              {msg.photo ? (
                <img
                  src={msg.photo}
                  alt={msg.name}
                  className="dignitary-photo"
                  loading="lazy"
                />
              ) : (
                <div className="dignitary-photo-placeholder" aria-label={`${msg.name} photo placeholder`}>
                  <User size={24} />
                  <span>Photo</span>
                </div>
              )}
              <div style={{ flex: 1 }}>
                <h3 className="card-title" style={{ margin: 0 }}>{msg.name}</h3>
                <p className="muted-text" style={{ margin: '4px 0 0', fontWeight: 600 }}>
                  {msg.designation}
                </p>
                <p className="muted-text" style={{ margin: '2px 0 0', fontSize: '0.85rem' }}>
                  {msg.organization}
                </p>
                {msg.contactLines.length > 0 && (
                  <p className="muted-text" style={{ margin: '4px 0 0', fontSize: '0.8rem' }}>
                    {msg.contactLines.join(' • ')}
                  </p>
                )}
              </div>
            </div>
            <div className="stack-sm">
              {(expandedIds[msg.id] ? msg.paragraphs : msg.paragraphs.slice(0, 1)).map((para, idx) => (
                <p key={idx} style={{ margin: 0, lineHeight: 1.6 }}>
                  {para}
                </p>
              ))}
              {msg.paragraphs.length > 1 && (
                <div>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => toggleExpand(msg.id)}
                  >
                    {expandedIds[msg.id] ? 'Show less' : 'Read more'}
                  </button>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
