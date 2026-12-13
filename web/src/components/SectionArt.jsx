import React from 'react'

// Rotating ellipses for the university track, a geometric construction for school.
export default function SectionArt({ school = false }) {
  return (
    <svg viewBox="0 0 156 104" className="section-art" fill="none" stroke="currentColor" aria-hidden="true">
      {school ? (
        <>
          <circle cx="80" cy="52" r="44" strokeDasharray="3 3" />
          <path d="M40 70 98 12 120 70Z" fill="currentColor" fillOpacity=".06" strokeWidth="1.6" />
          <path d="M98 12V70M90 70V62H98M80 52L120 70M40 70 80 52" />
          <circle cx="80" cy="52" r="3" fill="currentColor" />
          {[40, 120].map((x) => (
            <circle key={x} cx={x} cy="70" r="3" fill="currentColor" />
          ))}
          <circle cx="98" cy="12" r="5" fill="var(--signal)" stroke="none" />
        </>
      ) : (
        <>
          {Array.from({ length: 14 }, (_, i) => (
            <ellipse
              key={i}
              cx="78"
              cy="52"
              rx="58"
              ry="18"
              transform={'rotate(' + (i * 6 - 39) + ' 78 52)'}
              opacity={0.35 + i * 0.04}
            />
          ))}
          <circle cx="78" cy="52" r="3" fill="currentColor" />
          <circle cx="123" cy="16" r="5" fill="var(--signal)" stroke="none" />
        </>
      )}
    </svg>
  )
}
