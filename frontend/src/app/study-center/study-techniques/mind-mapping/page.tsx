'use client';

import React, { useState, useRef } from 'react';
import { Header } from '../../../../components/Header';
import { BackButton } from '../../../../components/BackButton';
import {
  Map,
  Plus,
  Trash2,
  Edit3,
  CheckCircle,
  Lightbulb
} from 'lucide-react';

interface MindMapNode {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  connections: string[];
}

interface MindMap {
  id: string;
  title: string;
  nodes: MindMapNode[];
  createdAt: Date;
  lastModified: Date;
}

const colors = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b',
  '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'
];

export default function MindMappingPage() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [mindMaps, setMindMaps] = useState<MindMap[]>([]);
  const [currentMap, setCurrentMap] = useState<MindMap | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [draggedNode, setDraggedNode] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [newMapTitle, setNewMapTitle] = useState('');
  const [showNewMapForm, setShowNewMapForm] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionStart, setConnectionStart] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);

  const createNewMap = () => {
    if (!newMapTitle.trim()) return;

    const centerNode: MindMapNode = {
      id: 'center',
      text: newMapTitle,
      x: 400,
      y: 300,
      color: colors[0],
      connections: []
    };

    const newMap: MindMap = {
      id: Date.now().toString(),
      title: newMapTitle,
      nodes: [centerNode],
      createdAt: new Date(),
      lastModified: new Date()
    };

    setMindMaps([...mindMaps, newMap]);
    setCurrentMap(newMap);
    setNewMapTitle('');
    setShowNewMapForm(false);
  };

  const addNode = (x: number = 200, y: number = 200) => {
    if (!currentMap) return;

    const newNode: MindMapNode = {
      id: Date.now().toString(),
      text: 'New Idea',
      x,
      y,
      color: colors[Math.floor(Math.random() * colors.length)],
      connections: []
    };

    const updatedMap = {
      ...currentMap,
      nodes: [...currentMap.nodes, newNode],
      lastModified: new Date()
    };

    setCurrentMap(updatedMap);
    setMindMaps(mindMaps.map(m => m.id === updatedMap.id ? updatedMap : m));
  };



  const deleteNode = (nodeId: string) => {
    if (!currentMap || nodeId === 'center') return;

    const updatedMap = {
      ...currentMap,
      nodes: currentMap.nodes
        .filter(node => node.id !== nodeId)
        .map(node => ({
          ...node,
          connections: node.connections.filter(conn => conn !== nodeId)
        })),
      lastModified: new Date()
    };

    setCurrentMap(updatedMap);
    setMindMaps(mindMaps.map(m => m.id === updatedMap.id ? updatedMap : m));
  };

  const startConnection = (nodeId: string) => {
    setIsConnecting(true);
    setConnectionStart(nodeId);
  };

  const completeConnection = (nodeId: string) => {
    if (!currentMap || !connectionStart || connectionStart === nodeId) {
      setIsConnecting(false);
      setConnectionStart(null);
      return;
    }

    const updatedMap = {
      ...currentMap,
      nodes: currentMap.nodes.map(node =>
        node.id === connectionStart
          ? { ...node, connections: [...node.connections, nodeId] }
          : node
      ),
      lastModified: new Date()
    };

    setCurrentMap(updatedMap);
    setMindMaps(mindMaps.map(m => m.id === updatedMap.id ? updatedMap : m));
    setIsConnecting(false);
    setConnectionStart(null);
  };

  const handleNodeMouseDown = (e: React.MouseEvent, nodeId: string) => {
    e.preventDefault();
    e.stopPropagation();

    if (isConnecting) {
      completeConnection(nodeId);
      return;
    }

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const node = currentMap?.nodes.find(n => n.id === nodeId);
    if (!node) return;

    setDraggedNode(nodeId);
    setSelectedNode(nodeId);
    setDragOffset({
      x: e.clientX - rect.left - node.x,
      y: e.clientY - rect.top - node.y
    });
  };



  const handleEditClick = (e: React.MouseEvent, nodeId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingNodeId(nodeId);
    setShowEditModal(true);
  };

  const updateNodeProperties = (nodeId: string, updates: Partial<MindMapNode>) => {
    if (!currentMap) return;

    const updatedMap = {
      ...currentMap,
      nodes: currentMap.nodes.map(node =>
        node.id === nodeId ? { ...node, ...updates } : node
      ),
      lastModified: new Date()
    };

    setCurrentMap(updatedMap);
    setMindMaps(mindMaps.map(m => m.id === updatedMap.id ? updatedMap : m));
  };

  const removeConnection = (fromNodeId: string, toNodeId: string) => {
    if (!currentMap) return;

    const updatedMap = {
      ...currentMap,
      nodes: currentMap.nodes.map(node =>
        node.id === fromNodeId
          ? { ...node, connections: node.connections.filter(conn => conn !== toNodeId) }
          : node
      ),
      lastModified: new Date()
    };

    setCurrentMap(updatedMap);
    setMindMaps(mindMaps.map(m => m.id === updatedMap.id ? updatedMap : m));
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggedNode || !currentMap) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const newX = e.clientX - rect.left - dragOffset.x;
    const newY = e.clientY - rect.top - dragOffset.y;

    const updatedMap = {
      ...currentMap,
      nodes: currentMap.nodes.map(node =>
        node.id === draggedNode ? { ...node, x: newX, y: newY } : node
      ),
      lastModified: new Date()
    };

    setCurrentMap(updatedMap);
  };

  const handleMouseUp = () => {
    if (draggedNode && currentMap) {
      setMindMaps(mindMaps.map(m => m.id === currentMap.id ? currentMap : m));
    }
    setDraggedNode(null);
  };

  const renderConnections = () => {
    if (!currentMap) return null;

    return currentMap.nodes.map(node =>
      node.connections.map(connId => {
        const targetNode = currentMap.nodes.find(n => n.id === connId);
        if (!targetNode) return null;

        return (
          <line
            key={`${node.id}-${connId}`}
            x1={node.x + 60}
            y1={node.y + 20}
            x2={targetNode.x + 60}
            y2={targetNode.y + 20}
            stroke="#000000"
            strokeWidth="2"
            markerEnd="url(#arrowhead)"
          />
        );
      })
    );
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Mind Mapping" />
      
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex items-center mb-6">
          <BackButton />
          <div className="flex items-center">
            <Map className="w-6 h-6 text-[var(--primary-color)] mr-2" />
            <h1 className="text-2xl font-bold text-[var(--primary-color)]">Mind Mapping</h1>
          </div>
        </div>

        {!currentMap ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Create New Map */}
            <div className="lg:col-span-2">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8 text-center">
                <Map className="w-16 h-16 text-[var(--primary-color)] mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-2">
                  Create Your First Mind Map
                </h2>
                <p className="text-[var(--secondary-color)] mb-6">
                  Visualize ideas and concepts with interactive mind mapping
                </p>
                <button
                  onClick={() => setShowNewMapForm(true)}
                  className="bg-[var(--glide-blue)] text-white px-6 py-3 rounded-lg hover:bg-blue-600 transition-colors"
                >
                  Create New Mind Map
                </button>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Saved Maps */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Saved Mind Maps
                </h3>
                {mindMaps.length === 0 ? (
                  <p className="text-[var(--secondary-color)] text-sm">No mind maps yet</p>
                ) : (
                  <div className="space-y-3">
                    {mindMaps.map((map) => (
                      <div
                        key={map.id}
                        onClick={() => setCurrentMap(map)}
                        className="p-3 bg-[var(--muted)] rounded-lg cursor-pointer hover:bg-[var(--muted)] transition-colors"
                      >
                        <div className="font-medium text-[var(--primary-color)]">
                          {map.title}
                        </div>
                        <div className="text-xs text-[var(--secondary-color)] mt-1">
                          {map.nodes.length} nodes • {map.lastModified.toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* How it Works */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">How it Works</h3>
                <div className="space-y-3 text-sm text-[var(--secondary-color)]">
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Start with a central topic or concept</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Add related ideas as connected nodes</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Use colors to categorize concepts</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Draw connections between related ideas</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Canvas */}
            <div className="lg:col-span-3">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-4">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-[var(--primary-color)]">
                    {currentMap.title}
                  </h2>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => addNode()}
                      className="flex items-center bg-[var(--glide-blue)] text-white px-3 py-2 rounded-lg hover:bg-blue-600 transition-colors text-sm"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Add Node
                    </button>
                    <button
                      onClick={() => setCurrentMap(null)}
                      className="bg-[var(--muted)]0 text-white px-3 py-2 rounded-lg hover:bg-gray-600 transition-colors text-sm"
                    >
                      Close
                    </button>
                  </div>
                </div>

                <div
                  ref={canvasRef}
                  className="relative w-full h-96 bg-[var(--muted)] rounded-lg border-2 border-dashed border-[var(--border)] overflow-hidden"
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onDoubleClick={(e) => {
                    const rect = canvasRef.current?.getBoundingClientRect();
                    if (rect) {
                      addNode(e.clientX - rect.left - 60, e.clientY - rect.top - 20);
                    }
                  }}
                >
                  <svg className="absolute inset-0 w-full h-full pointer-events-none">
                    <defs>
                      <marker
                        id="arrowhead"
                        markerWidth="10"
                        markerHeight="7"
                        refX="9"
                        refY="3.5"
                        orient="auto"
                      >
                        <polygon
                          points="0 0, 10 3.5, 0 7"
                          fill="#000000"
                        />
                      </marker>
                    </defs>
                    {renderConnections()}
                  </svg>

                  {currentMap.nodes.map((node) => (
                    <div
                      key={node.id}
                      className={`absolute cursor-move select-none group ${
                        isConnecting ? 'cursor-crosshair' : ''
                      } ${selectedNode === node.id ? 'ring-2 ring-blue-400' : ''}`}
                      style={{
                        left: node.x,
                        top: node.y,
                        backgroundColor: node.color,
                        color: 'white'
                      }}
                      onMouseDown={(e) => handleNodeMouseDown(e, node.id)}
                    >
                      <div className="px-3 py-2 rounded-lg shadow-lg min-w-24 text-center relative">
                        {/* Connection points on all sides */}
                        <div className="absolute -left-2 top-1/2 transform -translate-y-1/2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              startConnection(node.id);
                            }}
                            className="w-4 h-4 bg-[var(--card)] border-2 border-gray-400 dark:border-[var(--border)] rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-blue-100 hover:border-blue-400 dark:hover:bg-[var(--muted)] dark:hover:border-[var(--glide-blue)]"
                            title="Connect from left"
                          />
                        </div>
                        <div className="absolute -right-2 top-1/2 transform -translate-y-1/2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              startConnection(node.id);
                            }}
                            className="w-4 h-4 bg-[var(--card)] border-2 border-gray-400 dark:border-[var(--border)] rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-blue-100 hover:border-blue-400 dark:hover:bg-[var(--muted)] dark:hover:border-[var(--glide-blue)]"
                            title="Connect from right"
                          />
                        </div>
                        <div className="absolute -top-2 left-1/2 transform -translate-x-1/2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              startConnection(node.id);
                            }}
                            className="w-4 h-4 bg-[var(--card)] border-2 border-gray-400 dark:border-[var(--border)] rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-blue-100 hover:border-blue-400 dark:hover:bg-[var(--muted)] dark:hover:border-[var(--glide-blue)]"
                            title="Connect from top"
                          />
                        </div>
                        <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              startConnection(node.id);
                            }}
                            className="w-4 h-4 bg-[var(--card)] border-2 border-gray-400 dark:border-[var(--border)] rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-blue-100 hover:border-blue-400 dark:hover:bg-[var(--muted)] dark:hover:border-[var(--glide-blue)]"
                            title="Connect from bottom"
                          />
                        </div>

                        <span>{node.text}</span>
                        <button
                          onClick={(e) => handleEditClick(e, node.id)}
                          className="absolute -top-1 -right-1 bg-[var(--card)] text-[var(--text-secondary)] rounded-full w-5 h-5 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-xs hover:bg-[var(--muted)]"
                          title="Edit node properties"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>

                      {selectedNode === node.id && node.id !== 'center' && (
                        <div className="absolute -top-8 left-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteNode(node.id);
                            }}
                            className="bg-red-500 text-white p-1 rounded text-xs hover:bg-red-600"
                            title="Delete node"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {isConnecting && (
                  <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <p className="text-blue-700 text-sm">
                      Click on another node to create a connection, or click anywhere else to cancel.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Controls */}
            <div className="space-y-6">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Controls
                </h3>
                <div className="space-y-3 text-sm text-[var(--secondary-color)]">
                  <div>• Double-click canvas to add new node</div>
                  <div>• Click edit button to change text, color & connections</div>
                  <div>• Drag nodes to move them around</div>
                  <div>• Hover over node to see connection points</div>
                  <div>• Click connection point, then click target node</div>
                </div>
              </div>

              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4 flex items-center">
                  <Lightbulb className="w-5 h-5 mr-2" />
                  Tips
                </h3>
                <div className="space-y-3 text-sm text-[var(--secondary-color)]">
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Start with broad concepts, then add details</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Use different colors for different categories</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Keep text short and concise</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Edit Node Modal */}
      {showEditModal && editingNodeId && currentMap && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[var(--card)] rounded-lg p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
            {(() => {
              const editingNode = currentMap.nodes.find(n => n.id === editingNodeId);
              if (!editingNode) return null;

              return (
                <>
                  <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                    Edit Node
                  </h3>

                  <div className="space-y-4">
                    {/* Node Text */}
                    <div>
                      <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                        Node Text
                      </label>
                      <input
                        type="text"
                        defaultValue={editingNode.text}
                        onChange={(e) => updateNodeProperties(editingNodeId, { text: e.target.value })}
                        className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                        placeholder="Enter node text..."
                      />
                    </div>

                    {/* Node Color */}
                    <div>
                      <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                        Node Color
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {colors.map((color) => (
                          <button
                            key={color}
                            onClick={() => updateNodeProperties(editingNodeId, { color })}
                            className={`w-12 h-12 rounded-lg border-2 transition-all ${
                              editingNode.color === color
                                ? 'border-gray-800 scale-110'
                                : 'border-[var(--border)] hover:border-gray-500'
                            }`}
                            style={{ backgroundColor: color }}
                            title={`Select ${color}`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Connections Management */}
                    <div>
                      <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                        Connections ({editingNode.connections.length})
                      </label>
                      {editingNode.connections.length === 0 ? (
                        <p className="text-sm text-[var(--secondary-color)] italic">
                          No connections yet. Use connection points to create connections.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-32 overflow-y-auto">
                          {editingNode.connections.map((connId) => {
                            const targetNode = currentMap.nodes.find(n => n.id === connId);
                            if (!targetNode) return null;

                            return (
                              <div
                                key={connId}
                                className="flex items-center justify-between p-2 bg-[var(--muted)] rounded border"
                              >
                                <div className="flex items-center">
                                  <div
                                    className="w-4 h-4 rounded-full mr-2"
                                    style={{ backgroundColor: targetNode.color }}
                                  />
                                  <span className="text-sm font-medium">
                                    {targetNode.text}
                                  </span>
                                </div>
                                <button
                                  onClick={() => removeConnection(editingNodeId, connId)}
                                  className="text-red-500 hover:text-red-700 transition-colors"
                                  title="Remove connection"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Incoming Connections */}
                    <div>
                      <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                        Incoming Connections
                      </label>
                      {(() => {
                        const incomingConnections = currentMap.nodes.filter(node =>
                          node.connections.includes(editingNodeId)
                        );

                        if (incomingConnections.length === 0) {
                          return (
                            <p className="text-sm text-[var(--secondary-color)] italic">
                              No incoming connections.
                            </p>
                          );
                        }

                        return (
                          <div className="space-y-2 max-h-32 overflow-y-auto">
                            {incomingConnections.map((sourceNode) => (
                              <div
                                key={sourceNode.id}
                                className="flex items-center justify-between p-2 bg-blue-50 rounded border border-blue-200"
                              >
                                <div className="flex items-center">
                                  <div
                                    className="w-4 h-4 rounded-full mr-2"
                                    style={{ backgroundColor: sourceNode.color }}
                                  />
                                  <span className="text-sm font-medium">
                                    {sourceNode.text}
                                  </span>
                                </div>
                                <button
                                  onClick={() => removeConnection(sourceNode.id, editingNodeId)}
                                  className="text-red-500 hover:text-red-700 transition-colors"
                                  title="Remove incoming connection"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="flex space-x-3 mt-6">
                    <button
                      onClick={() => {
                        setShowEditModal(false);
                        setEditingNodeId(null);
                      }}
                      className="flex-1 bg-[var(--glide-blue)] text-white py-3 rounded-lg hover:bg-blue-600 transition-colors"
                    >
                      Done
                    </button>
                    {editingNode.id !== 'center' && (
                      <button
                        onClick={() => {
                          deleteNode(editingNodeId);
                          setShowEditModal(false);
                          setEditingNodeId(null);
                        }}
                        className="bg-red-500 text-white px-4 py-3 rounded-lg hover:bg-red-600 transition-colors"
                      >
                        Delete Node
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* New Map Modal */}
      {showNewMapForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[var(--card)] rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
              Create New Mind Map
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Central Topic
                </label>
                <input
                  type="text"
                  value={newMapTitle}
                  onChange={(e) => setNewMapTitle(e.target.value)}
                  placeholder="e.g., Photosynthesis, World War II, etc."
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={createNewMap}
                  disabled={!newMapTitle.trim()}
                  className="flex-1 bg-[var(--glide-blue)] text-white py-3 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Create Map
                </button>
                <button
                  onClick={() => {
                    setShowNewMapForm(false);
                    setNewMapTitle('');
                  }}
                  className="flex-1 bg-[var(--muted)]0 text-white py-3 rounded-lg hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
