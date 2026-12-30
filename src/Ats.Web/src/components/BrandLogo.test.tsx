// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { BrandLink } from './BrandLink';

it('should_name_the_home_link_after_the_product', () => {
  render(<BrandLink to="/" />, { wrapper: MemoryRouter });

  expect(screen.getByRole('link', { name: 'atStep' }).getAttribute('href')).toBe('/');
});
