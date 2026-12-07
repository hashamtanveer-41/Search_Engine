// PermissionRequired: what a page shows in place of what the person may not open: what it is, the
// permission that opens it, and who can give it, centred where the page's content would be.
//
//   <PermissionRequired what="Cloud accounts" permission="Can manage deployments" />
import * as React from 'react';
import { Lock } from 'lucide-react';
import { cn } from '../lib/utils';
import { Empty } from './empty';

export interface PermissionRequiredProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** What may not be opened: "Cloud accounts". */
  what: string;
  /** The permission that opens it: "Can manage deployments". */
  permission: string;
  /** Who can grant it, in place of the default. */
  hint?: React.ReactNode;
  /** A way to ask for it (a button). */
  action?: React.ReactNode;
}

function PermissionRequired({ what, permission, hint = 'An organization owner can grant it from the Team page.', action, className, ...props }: PermissionRequiredProps) {
  return (
    <Empty data-slot="permission-required" icon={<Lock />} title={`You can’t open ${what}`} action={action} className={cn(className)} {...props}>
      It needs the <strong className="font-medium text-foreground">{permission}</strong> permission. {hint}
    </Empty>
  );
}

export { PermissionRequired };
