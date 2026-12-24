import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createMockMemeBattleBundle } from '../mocks/mockService';
import { parseCacheHeaders } from '../services/httpApi';

function renderWithMock(
  initialIdentity: 'guest' | 'user' | 'admin' = 'guest',
  options?: { empty?: boolean; forceError?: 'network' | null },
) {
  window.history.pushState({}, '', '/');
  const bundle = createMockMemeBattleBundle({
    initialIdentity,
    latencyMs: 0,
    initialCaptions: options?.empty ? [] : undefined,
    forceError: options?.forceError ?? null,
  });
  const utils = render(
    <App
      injectedServices={{
        api: bundle.api,
        auth: bundle.auth,
        isMockMode: true,
      }}
    />,
  );
  return { ...utils, bundle };
}

describe('parseCacheHeaders', () => {
  it('parses HIT and numeric TTL including zero', () => {
    const h1 = new Headers({ 'X-Cache': 'HIT', 'X-Cache-TTL': '24' });
    expect(parseCacheHeaders(h1, 1000)).toEqual({
      status: 'HIT',
      ttlSeconds: 24,
      receivedAtMs: 1000,
      simulated: false,
    });

    const hZero = new Headers({ 'X-Cache': 'MISS', 'X-Cache-TTL': '0' });
    expect(parseCacheHeaders(hZero, 1000)).toEqual({
      status: 'MISS',
      ttlSeconds: 0,
      receivedAtMs: 1000,
      simulated: false,
    });
  });

  it('treats missing or invalid headers as UNKNOWN and null TTL', () => {
    const hEmpty = new Headers();
    expect(parseCacheHeaders(hEmpty, 1000)).toEqual({
      status: 'UNKNOWN',
      ttlSeconds: null,
      receivedAtMs: 1000,
      simulated: false,
    });

    const hBad = new Headers({ 'X-Cache': 'MAYBE', 'X-Cache-TTL': '-5' });
    expect(parseCacheHeaders(hBad, 1000)).toEqual({
      status: 'UNKNOWN',
      ttlSeconds: null,
      receivedAtMs: 1000,
      simulated: false,
    });
  });
});

describe('Meme Battle App', () => {
  it('renders guest Battle Arena and opens/closes sign-in modal with Escape', async () => {
    const user = userEvent.setup();
    renderWithMock('guest');

    expect(await screen.findByText('MAKE US LAUGH.')).toBeInTheDocument();
    expect(await screen.findByText('BATTLE #001')).toBeInTheDocument();
    expect(
      await screen.findAllByText(/When you fix one bug and unlock seven more/i),
    ).not.toHaveLength(0);

    const signInBtn = screen.getByRole('button', { name: /^SIGN IN$/i });
    await user.click(signInBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('READY TO RUMBLE?')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('allows authenticated player to validate, submit a caption, and see success overlay', async () => {
    const user = userEvent.setup();
    renderWithMock('user');

    expect(await screen.findByText('BRING THE FUNNY.')).toBeInTheDocument();
    const input = await screen.findByLabelText(/YOUR CAPTION/i);

    // Empty submission shows validation error
    await user.click(screen.getByRole('button', { name: /DROP CAPTION/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/between 1 and 150 characters/i);

    // Valid submission creates caption and clears draft
    await user.type(input, 'My fresh buildathon roast!');
    await user.click(screen.getByRole('button', { name: /DROP CAPTION/i }));

    await waitFor(() => {
      expect(input).toHaveValue('');
    });
    expect(await screen.findAllByText('CAPTION DROPPED!')).not.toHaveLength(0);
    expect(await screen.findAllByText(/My fresh buildathon roast!/i)).not.toHaveLength(0);
  });

  it('disables self-voting, prevents duplicate vote, and allows voting on another caption', async () => {
    const user = userEvent.setup();
    renderWithMock('user');

    // Wait for captions feed to render
    await waitFor(() => {
      expect(document.getElementById('caption-cap-1')).not.toBeNull();
      expect(document.getElementById('caption-cap-2')).not.toBeNull();
      expect(document.getElementById('caption-cap-7')).not.toBeNull();
    });

    // Bemnet owns cap-7
    const ownCard = document.getElementById('caption-cap-7')!;
    expect(within(ownCard).getByRole('button', { name: /YOUR CAPTION/i })).toBeDisabled();

    // cap-2 is pre-voted in mock seed and can be clicked to undo the vote
    const votedCard = document.getElementById('caption-cap-2')!;
    expect(within(votedCard).getByRole('button', { name: /VOTED/i })).toHaveAttribute('aria-pressed', 'true');

    // cap-1 can be upvoted and increments from 42 -> 43, then undone back to 42
    const leadCard = document.getElementById('caption-cap-1')!;
    expect(within(leadCard).getByText('42 VOTES')).toBeInTheDocument();
    await user.click(within(leadCard).getByRole('button', { name: /UPVOTE/i }));

    await waitFor(() => {
      expect(within(leadCard).getByText('43 VOTES')).toBeInTheDocument();
      expect(within(leadCard).getByRole('button', { name: /VOTED/i })).toHaveAttribute('aria-pressed', 'true');
    });

    await user.click(within(leadCard).getByRole('button', { name: /VOTED/i }));
    await waitFor(() => {
      expect(within(leadCard).getByText('42 VOTES')).toBeInTheDocument();
      expect(within(leadCard).getByRole('button', { name: /UPVOTE/i })).toBeInTheDocument();
    });
  });

  it('lets admin remove a caption through the confirmation modal', async () => {
    const user = userEvent.setup();
    renderWithMock('admin');

    expect(await screen.findByText('Admin controls enabled.')).toBeInTheDocument();
    const menuBtn = await screen.findByRole('button', {
      name: /Moderation actions for CtrlAltElite/i,
    });
    await user.click(menuBtn);
    await user.click(await screen.findByRole('menuitem', { name: /Remove Caption/i }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('REMOVE THIS CAPTION?')).toBeInTheDocument();

    // Default focus is KEEP IT (cancel)
    expect(within(dialog).getByRole('button', { name: /KEEP IT/i })).toHaveFocus();

    await user.click(within(dialog).getByRole('button', { name: /^REMOVE$/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(document.getElementById('caption-cap-2')).toBeNull();
    });
    expect(await screen.findByText('Caption removed.')).toBeInTheDocument();
  });

  it('navigates to leaderboard, displays podium and simulated Redis refresh', async () => {
    const user = userEvent.setup();
    renderWithMock('user');

    await screen.findByText('BRING THE FUNNY.');
    const lbLink = await screen.findByRole('link', { name: /VIEW FULL LEADERBOARD/i });
    await user.click(lbLink);

    expect(await screen.findByText('THE HALL OF LOL')).toBeInTheDocument();
    expect(await screen.findByText('SIMULATED REDIS')).toBeInTheDocument();

    // Refresh forces MISS in mock service
    await user.click(screen.getByRole('button', { name: /Refresh Redis leaderboard cache/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('MISS');
    });
  });

  it('renders empty state when there are no captions', async () => {
    renderWithMock('user', { empty: true });
    expect(await screen.findByText('AWKWARD SILENCE...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /WRITE THE FIRST CAPTION/i })).toBeInTheDocument();
  });
});
