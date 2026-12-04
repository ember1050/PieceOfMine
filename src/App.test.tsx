import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('PieceOfMine prototype', () => {
  it('creates an individually tracked batch from the Pieces shelf', async () => {
    const user = userEvent.setup()
    render(<App />)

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
    render(<App />)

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
    expect(
      screen.getByText('Blue hour · Bone-dry'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Open studio/i }))
    expect(
      screen.getByText('Handle is dry and the rim stayed round.'),
    ).toBeInTheDocument()
  })

  it('edits piece metadata without creating a progress activity', async () => {
    const user = userEvent.setup()
    render(<App />)

    const todayCard = screen.getByRole('button', {
      name: /TODAY’S STUDIO LOG/i,
    })
    expect(todayCard).toHaveTextContent('1 activity recorded')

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
    await user.selectOptions(screen.getByLabelText(/Clay body/i), 'Speckled Buff')
    await user.click(screen.getByRole('button', { name: 'Save details' }))

    expect(
      screen.getByText('Details saved — no progress logged'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Studio mug' }),
    ).toBeInTheDocument()

    const closeButtons = screen.getAllByRole('button', { name: 'Close' })
    await user.click(closeButtons[closeButtons.length - 1])
    expect(todayCard).toHaveTextContent('1 activity recorded')
  })
})
