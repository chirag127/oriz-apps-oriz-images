import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { QrTool } from '@/components/tools/QrTool';

export const metadata = toolMetadata('qr');

export default function QrPage() {
  return (
    <ToolPage slug="qr">
      <QrTool />
    </ToolPage>
  );
}
