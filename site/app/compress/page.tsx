import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { CompressTool } from '@/components/tools/CompressTool';

export const metadata = toolMetadata('compress');

export default function CompressPage() {
  return (
    <ToolPage slug="compress">
      <CompressTool />
    </ToolPage>
  );
}
