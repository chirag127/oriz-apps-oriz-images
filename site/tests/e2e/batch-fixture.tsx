import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BackgroundRemoveTool } from '@/components/tools/BackgroundRemoveTool';
import { CompressTool } from '@/components/tools/CompressTool';
import { ConvertTool } from '@/components/tools/ConvertTool';
import { ResizeTool } from '@/components/tools/ResizeTool';
import { OcrTool } from '@/components/tools/OcrTool';

const tool = location.pathname.split('/')[2];
const container = document.getElementById('root');
if (!container) throw new Error('Batch fixture root is missing.');
const root = createRoot(container);
root.render(
  <StrictMode>
    {tool === 'convert' ? <ConvertTool /> : tool === 'resize' ? <ResizeTool /> : tool === 'background-remove' ? <BackgroundRemoveTool /> : tool === 'ocr' ? <OcrTool /> : <CompressTool />}
  </StrictMode>,
);
document.addEventListener('unmount-batch-fixture', () => root.unmount(), { once: true });
