import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { QrScanTool } from '@/components/tools/QrScanTool';

export const metadata = toolMetadata('qr-scan');

export default function QrScanPage() {
  return (
    <ToolPage slug="qr-scan">
      <QrScanTool />
    </ToolPage>
  );
}
