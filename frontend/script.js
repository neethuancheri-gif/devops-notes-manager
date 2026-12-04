const list = document.getElementById('note-list');
const count = document.getElementById('count');
const message = document.getElementById('message');
const form = document.getElementById('note-form');

async function loadNotes() {
  count.textContent = 'Loading...';
  list.replaceChildren();
  try {
    const response = await fetch('/api/notes');
    if (!response.ok) throw new Error('API request failed');
    const notes = await response.json();
    count.textContent = `${notes.length} note(s)`;
    notes.slice().reverse().forEach(note => {
      const item = document.createElement('li');
      const title = document.createElement('span');
      const category = document.createElement('span');
      const content = document.createElement('span');
      const date = document.createElement('span');
      title.className = 'note-title';
      category.className = 'note-category';
      content.className = 'note-content';
      date.className = 'note-date';
      title.textContent = note.title;
      category.textContent = note.category;
      content.textContent = note.content;
      date.textContent = new Date(note.createdAt).toLocaleString();
      item.append(title, category, content, date);
      list.appendChild(item);
    });
  } catch (error) {
    count.textContent = 'Could not load notes.';
    message.textContent = 'Check that the backend container is running.';
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  message.textContent = 'Saving...';
  const note = {
    title: document.getElementById('title').value.trim(),
    category: document.getElementById('category').value.trim(),
    content: document.getElementById('content').value.trim()
  };
  try {
    const response = await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(note)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not save');
    form.reset();
    message.textContent = 'Note added successfully.';
    await loadNotes();
  } catch (error) {
    message.textContent = error.message;
  }
});

document.getElementById('refresh').addEventListener('click', loadNotes);
loadNotes();
