import { ToolPage, toolMetadata } from '@/components/tool/ToolPage';
import { CropTool } from '@/components/tools/CropTool';

export const metadata = toolMetadata('crop');

export default function CropPage() {
  return (
    <ToolPage slug="crop">
      <CropTool />
    </ToolPage>
  );
}
