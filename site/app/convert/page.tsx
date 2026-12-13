import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { ConvertTool } from '@/components/tools/ConvertTool';

export const metadata = toolMetadata('convert');

export default function ConvertPage() {
  return (
    <ToolPage slug="convert">
      <ConvertTool />
    </ToolPage>
  );
}
