import React from 'react'

function combineEntriesByUser(entries) {
  const grouped = {};

  entries.forEach((entry) => {
    const email = entry.users?.email || "unknown";
    if (!grouped[email]) grouped[email] = [];
    grouped[email].push(entry.content);
  });

  const combined = {};
  for (const email in grouped) {
    combined[email] = grouped[email].join("\n\n");
  }
  return combined;
}

export default combineEntriesByUser