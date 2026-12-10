import { RoomBridge } from './RoomBridge.jsx'
import { RoomDrawer } from './RoomDrawer.jsx'
import { RoomPanel } from './RoomPanel.jsx'

// Static layout (reads no state). The outer element is the CSS container: below 600px of AVAILABLE width
// (not viewport width) the two-column grid becomes a stacked drawer — see ChatWorkspace.css.
export function ChatWorkspace() {
  return (
    <main id="main" className="chat-workspace-container">
      <RoomBridge />
      <div className="chat-workspace">
        <RoomDrawer />
        <RoomPanel />
      </div>
    </main>
  )
}