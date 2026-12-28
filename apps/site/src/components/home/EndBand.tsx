// The closing section: install, try it, or take the agent prompt.
import { Link } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { CRATE_NAME, GO_MODULE_PATH, INSTALL_COMMANDS, PACKAGE_MANAGERS, PYPI_NAME } from '../../data/site.ts';
import type { PackageManager } from '../../data/site.ts';
import { usePackageManager } from '../../lib/packageManager.ts';
import { CopyButton } from '../CopyButton.tsx';
import { InstallCommand } from '../InstallLine.tsx';
import { ArrowIcon } from '../Icons.tsx';

type EndInstaller = PackageManager | 'pip' | 'cargo' | 'go';

const END_INSTALLERS: readonly EndInstaller[] = [...PACKAGE_MANAGERS, 'pip', 'cargo', 'go'];
const END_COMMANDS: Readonly<Record<EndInstaller, string>> = {
  ...INSTALL_COMMANDS,
  pip: `pip install ${PYPI_NAME}`,
  cargo: `cargo add ${CRATE_NAME}`,
  go: `go get ${GO_MODULE_PATH}`,
};

function isJsManager(value: EndInstaller): value is PackageManager {
  return value !== 'pip' && value !== 'cargo' && value !== 'go';
}

function EndInstallLine() {
  const [manager, setManager] = usePackageManager();
  const [selected, setSelected] = useState<EndInstaller | null>(null);
  const id = useId();
  const active: EndInstaller = selected ?? manager;
  const command = END_COMMANDS[active];
  return (
    <div className="install">
      <fieldset className="pm">
        <legend className="sr">Package manager</legend>
        {END_INSTALLERS.map((name) => (
          <span key={name} className="pm-opt">
            <input
              type="radio"
              id={`${id}-${name}`}
              name={`${id}-pm`}
              value={name}
              checked={active === name}
              onChange={() => {
                if (isJsManager(name)) {
                  setSelected(null);
                  setManager(name);
                } else {
                  setSelected(name);
                }
              }}
            />
            <label htmlFor={`${id}-${name}`}>{name}</label>
          </span>
        ))}
      </fieldset>
      <span className="install-cmd">
        <code id={`${id}-cmd`}><InstallCommand command={command} /></code>
        <CopyButton getText={() => command} describedBy={`${id}-cmd`} onLight />
      </span>
    </div>
  );
}

export function EndBand() {
  return (
    <section className="step end" id="start" aria-labelledby="h-end">
      <h2 id="h-end">Try it on your own rows.</h2>
      <EndInstallLine />
      <div className="actions">
        <Link to="/" hash="b2" className="btn btn-lg btn-primary">
          Try your JSON <ArrowIcon />
        </Link>
        <Link to="/" hash="b8" className="btn btn-lg btn-line">
          Get the agent prompt
        </Link>
      </div>
    </section>
  );
}
