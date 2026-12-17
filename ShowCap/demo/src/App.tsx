import { useState, type CSSProperties } from 'react';
import { Snowfall, useSnowfall } from '../../src';

const cardStyle: CSSProperties = {
  background: 'rgba(255, 255, 255, 0.08)',
  border: '1px solid rgba(148, 163, 184, 0.25)',
  borderRadius: 12,
  padding: 20,
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
};

const btnStyle: CSSProperties = {
  padding: '10px 18px',
  borderRadius: 8,
  border: '1px solid rgba(56, 189, 248, 0.5)',
  background: '#0284c7',
  color: '#fff',
  fontWeight: 600,
  cursor: 'pointer',
};

const inputStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid rgba(148, 163, 184, 0.35)',
  background: '#0f172a',
  color: '#f8fafc',
  fontSize: 14,
};

export function App() {
  const { pause, resume, clear } = useSnowfall();
  const [enabled, setEnabled] = useState(true);
  const [intensity, setIntensity] = useState(0.5);
  const [wind, setWind] = useState(0);
  const [maxDepth, setMaxDepth] = useState(18);
  const [drips, setDrips] = useState(true);
  const [autoDetect, setAutoDetect] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [lifted, setLifted] = useState(false);
  const [dynamicItems, setDynamicItems] = useState<number[]>([1, 2]);
  const [nextId, setNextId] = useState(3);
  const [nameInput, setNameInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [presetSelect, setPresetSelect] = useState('gentle');
  const [clickCount, setClickCount] = useState(0);

  const addDynamic = () => {
    setDynamicItems((prev) => [...prev, nextId]);
    setNextId((n) => n + 1);
  };

  const removeLastDynamic = () => {
    setDynamicItems((prev) => prev.slice(0, -1));
  };

  return (
    <div
      style={{
        minHeight: '220vh',
        background: 'linear-gradient(170deg, #071320 0%, #0f2942 45%, #163a59 100%)',
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <Snowfall
        enabled={enabled}
        intensity={intensity}
        wind={wind}
        maxDepth={maxDepth}
        drips={drips}
        autoDetect={autoDetect}
      />

      {/* Sticky Navbar */}
      <header
        data-testid="sticky-navbar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          background: 'rgba(7, 19, 32, 0.92)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid rgba(148, 163, 184, 0.25)',
          padding: '12px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <strong style={{ fontSize: 18 }}>react-snowcap</strong>
          <span style={{ color: '#94a3b8', fontSize: 13 }}>
            Sticky Navbar Demo
          </span>
        </div>
        <nav style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" onClick={pause} style={btnStyle}>
            Pause
          </button>
          <button type="button" onClick={resume} style={btnStyle}>
            Resume
          </button>
          <button
            type="button"
            onClick={clear}
            style={{ ...btnStyle, background: '#334155', borderColor: '#64748b' }}
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            style={{ ...btnStyle, background: '#0369a1' }}
          >
            Open Modal
          </button>
        </nav>
      </header>

      <main style={{ maxWidth: 960, margin: '0 auto', padding: '32px 24px' }}>
        <section style={{ marginBottom: 28 }}>
          <h1 style={{ margin: '0 0 8px', fontSize: 28 }}>
            Snowfall with UI Accumulation
          </h1>
          <p style={{ margin: 0, color: '#cbd5e1' }}>
            Snowflakes enter from the top and pile up on buttons, cards, inputs,
            sticky headers, and forced elements.
          </p>
        </section>

        {/* Controls Card */}
        <section
          style={{
            ...cardStyle,
            marginBottom: 28,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 16,
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span>Intensity: {intensity.toFixed(2)}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span>Wind: {wind} px/s</span>
            <input
              type="range"
              min={-120}
              max={120}
              step={10}
              value={wind}
              onChange={(e) => setWind(Number(e.target.value))}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span>Max Depth: {maxDepth} px</span>
            <input
              type="range"
              min={6}
              max={30}
              step={2}
              value={maxDepth}
              onChange={(e) => setMaxDepth(Number(e.target.value))}
            />
          </label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              Enabled
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={drips}
                onChange={(e) => setDrips(e.target.checked)}
              />
              Drips
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={autoDetect}
                onChange={(e) => setAutoDetect(e.target.checked)}
              />
              Auto-detect boxes
            </label>
          </div>
        </section>

        {/* Buttons & Inputs */}
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 20,
            marginBottom: 28,
          }}
        >
          <div style={cardStyle}>
            <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>Buttons & Actions</h2>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                data-testid="click-counter-btn"
                onClick={() => setClickCount((c) => c + 1)}
                style={btnStyle}
              >
                Clicked {clickCount}
              </button>
              <button
                type="button"
                onClick={() => setLifted((v) => !v)}
                style={{
                  ...btnStyle,
                  background: '#0f766e',
                  borderColor: '#2dd4bf',
                }}
              >
                Toggle Transform
              </button>
            </div>
            <div
              data-testid="transformed-card"
              style={{
                ...cardStyle,
                marginTop: 16,
                background: 'rgba(14, 165, 233, 0.16)',
                transform: lifted ? 'translateY(-14px) scale(1.02)' : 'none',
                transition: 'transform 150ms ease',
              }}
            >
              CSS Transform Card ({lifted ? 'Lifted' : 'Resting'})
            </div>
          </div>

          <div style={cardStyle}>
            <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>Inputs & Select</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                type="text"
                placeholder="Type your name..."
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                style={inputStyle}
              />
              <select
                value={presetSelect}
                onChange={(e) => setPresetSelect(e.target.value)}
                style={inputStyle}
              >
                <option value="gentle">Gentle Snowfall</option>
                <option value="blizzard">Blizzard</option>
              </select>
              <textarea
                rows={2}
                placeholder="Notes..."
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>
        </section>

        {/* data-snow & data-snow="off" + Add/Remove */}
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 20,
            marginBottom: 28,
          }}
        >
          <div style={cardStyle}>
            <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>
              Dynamic Add / Remove
            </h2>
            <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
              <button type="button" onClick={addDynamic} style={btnStyle}>
                Add Element
              </button>
              <button
                type="button"
                onClick={removeLastDynamic}
                style={{ ...btnStyle, background: '#b91c1c', borderColor: '#f87171' }}
              >
                Remove Element
              </button>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {dynamicItems.map((id) => (
                <div
                  key={id}
                  data-testid={`dynamic-item-${id}`}
                  style={{
                    ...cardStyle,
                    padding: '10px 14px',
                    background: 'rgba(56, 189, 248, 0.14)',
                  }}
                >
                  Dynamic #{id}
                </div>
              ))}
            </div>
          </div>

          <div style={cardStyle}>
            <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>
              data-snow Attributes
            </h2>
            <div
              data-snow=""
              data-testid="forced-snow"
              style={{
                display: 'inline-block',
                padding: '8px 14px',
                marginBottom: 12,
              }}
            >
              Plain box forced with data-snow
            </div>
            <div
              data-snow="off"
              data-testid="excluded-zone"
              style={{
                padding: 14,
                borderRadius: 8,
                border: '1px dashed #64748b',
                background: 'rgba(15, 23, 42, 0.5)',
              }}
            >
              <p style={{ margin: '0 0 10px', fontSize: 13, color: '#94a3b8' }}>
                data-snow="off" (excluded with children):
              </p>
              <button type="button" style={btnStyle}>
                Excluded Button
              </button>
            </div>
          </div>
        </section>

        {/* Nested Scroll Container */}
        <section style={{ ...cardStyle, marginBottom: 28 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>
            Nested Scroll Container
          </h2>
          <div
            data-testid="nested-scroll"
            style={{
              height: 180,
              overflowY: 'auto',
              padding: 16,
              borderRadius: 8,
              border: '1px solid rgba(148, 163, 184, 0.25)',
              background: 'rgba(15, 23, 42, 0.65)',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <button key={n} type="button" style={{ ...btnStyle, alignSelf: 'flex-start' }}>
                Nested Item #{n}
              </button>
            ))}
          </div>
        </section>

        {/* Long Scroll Content */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div data-testid="scroll-card-1" style={cardStyle}>
            <h3 style={{ margin: '0 0 8px' }}>Scrollable Card #1</h3>
            <p style={{ margin: 0, color: '#cbd5e1' }}>
              Scroll the page to verify snow caps stay glued to this card and hide
              under the sticky navbar.
            </p>
          </div>
          <div style={{ height: 900 }} />
          <div data-testid="scroll-card-2" style={cardStyle}>
            <h3 style={{ margin: '0 0 8px' }}>Deep Scroll Card #2</h3>
            <p style={{ margin: 0, color: '#cbd5e1' }}>
              Lower section card verifying long-scroll cap attachment.
            </p>
          </div>
        </section>
      </main>

      {/* Modal Overlay */}
      {modalOpen && (
        <div
          data-testid="modal-backdrop"
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 200,
            background: 'rgba(2, 6, 23, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <div
            style={{
              ...cardStyle,
              background: '#0f172a',
              maxWidth: 420,
              width: '100%',
            }}
          >
            <h2 style={{ margin: '0 0 10px' }}>Modal Dialog</h2>
            <p style={{ margin: '0 0 18px', color: '#cbd5e1' }}>
              Elements covered by this modal hide their snow caps.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              style={btnStyle}
            >
              Close Modal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
