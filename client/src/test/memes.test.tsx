import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createMockMemeBattleBundle } from '../mocks/mockService';

function renderAt(path: string, initialIdentity: 'guest' | 'user' | 'admin') {
  window.history.pushState({}, '', path);
  const bundle = createMockMemeBattleBundle({ initialIdentity, latencyMs: 0 });
  render(<App injectedServices={{ api: bundle.api, auth: bundle.auth, isMockMode: true }} />);
  return bundle;
}

// A GIF is sent unchanged, so this needs no canvas (jsdom has none).
const gif = () => new File(['GIF89a-test'], 'cat.gif', { type: 'image/gif' });

describe('meme submissions', () => {
  it('sends a user meme for review, then an admin publishes it under the same name', async () => {
    const user = userEvent.setup();
    URL.createObjectURL = () => 'blob:preview';
    URL.revokeObjectURL = () => undefined;
    const bundle = renderAt('/submit', 'user');

    await user.click(await screen.findByRole('button', { name: /send for review/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose an image first.');

    await user.upload(screen.getByLabelText('Image'), gif());
    await user.type(screen.getByLabelText('Title'), 'Monday mood');
    await user.click(screen.getByRole('button', { name: /send for review/i }));

    expect(await screen.findByRole('heading', { name: 'My memes' })).toBeInTheDocument();
    expect(await screen.findByText('Monday mood')).toBeInTheDocument();
    expect(screen.getByText('Waiting for review')).toBeInTheDocument();
    expect((await bundle.api.listMemes()).map((m) => m.title)).toEqual(['Office cat']);

    await user.click(screen.getByRole('button', { name: 'Admin' }));
    await user.click(await screen.findByRole('button', { name: /account menu/i }));
    await user.click(screen.getByRole('menuitem', { name: 'Admin Desk' }));
    await user.click(await screen.findByRole('button', { name: 'Approve Monday mood' }));
    expect(await screen.findByText(/was published/)).toBeInTheDocument();
    expect(await screen.findByText('No memes are waiting for review.')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Memes' }));
    const card = (await screen.findByRole('heading', { name: 'Monday mood' })).closest('li')!;
    expect(within(card).getByText('Bemnet')).toBeInTheDocument();
  });

  it('gives each meme its own captions and leaderboard', async () => {
    const user = userEvent.setup();
    const bundle = renderAt('/', 'admin');
    await screen.findByText('Admin controls enabled.');
    await bundle.api.submitMeme({ title: 'Second meme', imageBase64: 'R0lG' });
    await user.click(screen.getByRole('link', { name: 'Memes' }));
    await user.click(await screen.findByRole('link', { name: /Leaderboard for Office cat/ }));
    expect(await screen.findByText('9 CAPTIONS')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Memes' }));
    await user.click(await screen.findByRole('link', { name: /Leaderboard for Second meme/ }));
    expect(await screen.findByText('THE CROWN IS UP FOR GRABS!')).toBeInTheDocument();
    expect(screen.getByText('BATTLE #002')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /BACK TO THE BATTLE/ })[0]);
    expect(await screen.findByRole('heading', { name: 'Second meme' })).toBeInTheDocument();
    expect(await screen.findByText('AWKWARD SILENCE...')).toBeInTheDocument();
  });
});

describe('protected pages', () => {
  it.each(['/submit', '/my-memes', '/admin'])('asks guests to sign in on %s', async (path) => {
    renderAt(path, 'guest');
    expect(await screen.findByText('MEMBERS ONLY.')).toBeInTheDocument();
  });

  it('keeps regular users out of the admin desk', async () => {
    const user = userEvent.setup();
    renderAt('/admin', 'user');
    expect(await screen.findByText('NICE TRY, CHAMP.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /account menu/i }));
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'My Memes' })).toBeInTheDocument());
    expect(screen.queryByRole('menuitem', { name: 'Admin Desk' })).not.toBeInTheDocument();
  });
});
