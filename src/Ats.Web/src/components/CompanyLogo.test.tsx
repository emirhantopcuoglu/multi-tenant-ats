// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CompanyLogo } from './CompanyLogo';

describe('CompanyLogo', () => {
  it('should show the initials when the company has no logo', () => {
    const { container } = render(<CompanyLogo name="Pergel Yazılım" slug="pergel" logoId={null} />);

    expect(container.querySelector('img')).toBeNull();
    expect(container).toHaveTextContent('PY');
  });

  it('should load the logo from its versioned URL', () => {
    const { container } = render(<CompanyLogo name="Pergel Yazılım" slug="pergel" logoId="abc123" />);

    expect(container.querySelector('img')?.getAttribute('src')).toMatch(/\/public\/companies\/pergel\/logo\/abc123$/);
  });

  it('should fall back to the initials when the logo fails to load', () => {
    const { container } = render(<CompanyLogo name="Pergel Yazılım" slug="pergel" logoId="abc123" />);

    fireEvent.error(container.querySelector('img')!);

    expect(container.querySelector('img')).toBeNull();
    expect(container).toHaveTextContent('PY');
  });
});
