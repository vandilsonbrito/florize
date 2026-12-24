import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DashboardMenu } from './dashboard-menu';

const render = (roleLabel?: string) =>
  renderToStaticMarkup(
    <DashboardMenu
      storeName="Casa Jacinta"
      personName="Marina Lopes"
      roleLabel={roleLabel}
      items={[]}
      onSignOut={() => undefined}
    />,
  );

describe('DashboardMenu', () => {
  it('DSYS-139 shows the role after the name, when the screen gives it', () => {
    expect(render('dona ou dono')).toContain('>Marina Lopes, dona ou dono<');
    expect(render()).toContain('>Marina Lopes<');
  });
});
