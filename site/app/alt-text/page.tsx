import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { AltTextTool } from '@/components/tools/AltTextTool';

export const metadata = toolMetadata('alt-text');

export default function AltTextPage() {
  return (
    <ToolPage slug="alt-text">
      <AltTextTool />
    </ToolPage>
  );
}
