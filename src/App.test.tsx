import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { createMemoryPhotoStore } from './photos/photoStore'
import { initialSeed } from './store/seed'
import { createMemoryStore } from './store/store'
import { StudioProvider } from './store/StudioProvider'
import { applyChanges, emptyTables } from './store/tables'

function renderStudio() {
  const store = createMemoryStore(
    applyChanges(emptyTables(), initialSeed(new Date(), true)),
  )
  render(
    <StudioProvider store={store} photos={createMemoryPhotoStore()}>
      <App />
    </StudioProvider>,
  )
  return store
}

describe('PieceOfMine', () => {
  it('creates an individually tracked batch from the Pieces shelf', async () => {
    const user = userEvent.setup()
    renderStudio()

    expect(
      screen.getByRole('heading', { name: 'Pieces', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Greenware' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Bisque' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'New piece' }))
    await user.click(screen.getByRole('button', { name: 'Bowl' }))
    await user.click(screen.getByRole('button', { name: 'Increase quantity' }))
    await user.click(screen.getByRole('button', { name: 'Increase quantity' }))
    await user.type(
      screen.getByLabelText(/Set or series name/i),
      'Breakfast bowls',
    )
    await user.click(screen.getByRole('button', { name: 'Create 3 pieces' }))

    expect(screen.getByText('3 pieces added to Greenware')).toBeInTheDocument()
    expect(screen.getByText('Bowl 009')).toBeInTheDocument()
    expect(screen.getByText('Bowl 010')).toBeInTheDocument()
    expect(screen.getByText('Bowl 011')).toBeInTheDocument()
  })

  it('adds a progress update to today’s diary automatically', async () => {
    const user = userEvent.setup()
    renderStudio()

    await user.click(
      screen.getByRole('button', { name: /Log progress for Blue hour/i }),
    )

    await user.selectOptions(
      screen.getByLabelText('Ceramic substage'),
      'bone-dry',
    )
    await user.type(
      screen.getByLabelText(/Studio note/i),
      'Handle is dry and the rim stayed round.',
    )
    await user.click(screen.getByRole('button', { name: 'Save to log' }))

    expect(screen.getByText('Blue hour updated')).toBeInTheDocument()

    const primaryNav = screen.getAllByRole('navigation', {
      name: 'Primary navigation',
    })[0]
    await user.click(within(primaryNav).getByRole('button', { name: 'Logbook' }))

    expect(
      screen.getByRole('heading', { name: 'Logbook', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Blue hour · Bone-dry')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Studio day/ }))
    expect(
      screen.getByText('Handle is dry and the rim stayed round.'),
    ).toBeInTheDocument()
  })

  it('edits piece metadata without creating a progress activity', async () => {
    const user = userEvent.setup()
    renderStudio()

    const todayCard = screen.getByRole('button', {
      name: /TODAY’S STUDIO LOG/i,
    })
    expect(todayCard).toHaveTextContent(
      'Your first action will start it automatically',
    )

    await user.click(
      screen.getByRole('button', { name: /Open Blue hour, Leather-hard/i }),
    )
    await user.click(screen.getByRole('button', { name: 'Edit details' }))

    expect(
      screen.getByText('This changes the piece record only.'),
    ).toBeInTheDocument()

    const displayName = screen.getByLabelText(/Display name/i)
    await user.clear(displayName)
    await user.type(displayName, 'Studio mug')
    const clay = screen.getByLabelText(/Clay body/i)
    await user.clear(clay)
    await user.type(clay, 'Speckled Buff')
    await user.click(screen.getByRole('button', { name: 'Save details' }))

    expect(
      screen.getByText('Details saved — no progress logged'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Studio mug' }),
    ).toBeInTheDocument()

    const closeButtons = screen.getAllByRole('button', { name: 'Close' })
    await user.click(closeButtons[closeButtons.length - 1])
    expect(todayCard).toHaveTextContent(
      'Your first action will start it automatically',
    )
  })

  it('removes sample pieces when starting a real studio', async () => {
    const user = userEvent.setup()
    const store = renderStudio()

    await user.click(screen.getByRole('button', { name: 'Start my studio' }))

    expect(
      screen.getByText('Sample pieces removed. Your studio is ready.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Your shelves are ready')).toBeInTheDocument()
    expect(store.getSnapshot().tables.pieces).toHaveLength(0)
    expect(store.getSnapshot().tables.shelves).toHaveLength(4)
  })

  it('opens studio settings with backup and sample-data controls', async () => {
    const user = userEvent.setup()
    const store = renderStudio()

    await user.click(
      screen.getAllByRole('button', { name: 'Studio settings' })[0],
    )

    expect(
      screen.getByRole('heading', { name: 'Studio data' }),
    ).toBeInTheDocument()
    expect(screen.getByText('You haven’t made a backup yet.')).toBeInTheDocument()
    expect(screen.getByText('Version test')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Remove sample pieces' }),
    )
    expect(store.getSnapshot().tables.pieces).toHaveLength(0)
    expect(
      screen.getByRole('button', { name: 'Add sample pieces' }),
    ).toBeInTheDocument()
  })
})
