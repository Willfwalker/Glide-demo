'use client';

import React, { useState } from 'react';
import { Header } from '../../../../components/Header';
import { BackButton } from '../../../../components/BackButton';
import {
  BookOpen,
  Home,
  MapPin,
  Trash2,
  CheckCircle,
  Lightbulb,
  Eye,
  Target
} from 'lucide-react';

interface MemoryLocation {
  id: string;
  name: string;
  description: string;
  order: number;
  memoryItem: string;
  visualization: string;
}

interface MemoryPalace {
  id: string;
  name: string;
  description: string;
  locations: MemoryLocation[];
  createdAt: Date;
  lastPracticed: Date;
  practiceCount: number;
}

export default function MemoryPalacePage() {
  const [palaces, setPalaces] = useState<MemoryPalace[]>([]);
  const [currentPalace, setCurrentPalace] = useState<MemoryPalace | null>(null);
  const [showNewPalaceForm, setShowNewPalaceForm] = useState(false);
  const [showNewLocationForm, setShowNewLocationForm] = useState(false);
  const [isPracticing, setIsPracticing] = useState(false);
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [newPalace, setNewPalace] = useState({
    name: '',
    description: ''
  });
  const [newLocation, setNewLocation] = useState({
    name: '',
    description: '',
    memoryItem: '',
    visualization: ''
  });

  const createNewPalace = () => {
    if (!newPalace.name.trim()) return;

    const palace: MemoryPalace = {
      id: Date.now().toString(),
      name: newPalace.name,
      description: newPalace.description,
      locations: [],
      createdAt: new Date(),
      lastPracticed: new Date(),
      practiceCount: 0
    };

    setPalaces([...palaces, palace]);
    setCurrentPalace(palace);
    setNewPalace({ name: '', description: '' });
    setShowNewPalaceForm(false);
  };

  const addLocation = () => {
    if (!currentPalace || !newLocation.name.trim()) return;

    const location: MemoryLocation = {
      id: Date.now().toString(),
      name: newLocation.name,
      description: newLocation.description,
      order: currentPalace.locations.length + 1,
      memoryItem: newLocation.memoryItem,
      visualization: newLocation.visualization
    };

    const updatedPalace = {
      ...currentPalace,
      locations: [...currentPalace.locations, location]
    };

    setCurrentPalace(updatedPalace);
    setPalaces(palaces.map(p => p.id === updatedPalace.id ? updatedPalace : p));
    setNewLocation({ name: '', description: '', memoryItem: '', visualization: '' });
    setShowNewLocationForm(false);
  };

  const deleteLocation = (locationId: string) => {
    if (!currentPalace) return;

    const updatedPalace = {
      ...currentPalace,
      locations: currentPalace.locations
        .filter(loc => loc.id !== locationId)
        .map((loc, index) => ({ ...loc, order: index + 1 }))
    };

    setCurrentPalace(updatedPalace);
    setPalaces(palaces.map(p => p.id === updatedPalace.id ? updatedPalace : p));
  };

  const startPractice = () => {
    if (!currentPalace || currentPalace.locations.length === 0) return;
    setIsPracticing(true);
    setPracticeIndex(0);
    setShowAnswer(false);
  };

  const nextLocation = () => {
    if (!currentPalace) return;
    
    if (practiceIndex < currentPalace.locations.length - 1) {
      setPracticeIndex(practiceIndex + 1);
      setShowAnswer(false);
    } else {
      // Practice completed
      const updatedPalace = {
        ...currentPalace,
        lastPracticed: new Date(),
        practiceCount: currentPalace.practiceCount + 1
      };
      setCurrentPalace(updatedPalace);
      setPalaces(palaces.map(p => p.id === updatedPalace.id ? updatedPalace : p));
      setIsPracticing(false);
      setPracticeIndex(0);
    }
  };

  const currentLocation = currentPalace?.locations[practiceIndex];

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Memory Palace" />
      
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center mb-6">
          <BackButton />
          <div className="flex items-center">
            <BookOpen className="w-6 h-6 text-[var(--primary-color)] mr-2" />
            <h1 className="text-2xl font-bold text-[var(--primary-color)]">Memory Palace</h1>
          </div>
        </div>

        {isPracticing && currentPalace && currentLocation ? (
          <div className="max-w-2xl mx-auto">
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8">
              <div className="text-center mb-6">
                <div className="text-sm text-[var(--secondary-color)] mb-2">
                  Location {practiceIndex + 1} of {currentPalace.locations.length}
                </div>
                <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                  {currentLocation.name}
                </h2>
                <p className="text-[var(--secondary-color)]">
                  {currentLocation.description}
                </p>
              </div>

              <div className="w-full bg-[var(--muted)] rounded-full h-2 mb-8">
                <div
                  className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((practiceIndex + 1) / currentPalace.locations.length) * 100}%` }}
                />
              </div>

              <div className="text-center mb-8">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
                  <Eye className="w-8 h-8 text-blue-600 mx-auto mb-3" />
                  <h3 className="text-lg font-semibold text-blue-800 mb-2">Visualize</h3>
                  <p className="text-blue-700">
                    {currentLocation.visualization || 'Imagine yourself in this location and create a vivid mental image.'}
                  </p>
                </div>

                {!showAnswer ? (
                  <button
                    onClick={() => setShowAnswer(true)}
                    className="bg-[var(--glide-blue)] text-white px-6 py-3 rounded-lg hover:bg-blue-600 transition-colors"
                  >
                    Reveal Memory Item
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                      <Target className="w-8 h-8 text-green-600 mx-auto mb-3" />
                      <h3 className="text-lg font-semibold text-green-800 mb-2">Memory Item</h3>
                      <p className="text-green-700 text-lg font-medium">
                        {currentLocation.memoryItem}
                      </p>
                    </div>
                    <button
                      onClick={nextLocation}
                      className="bg-green-500 text-white px-6 py-3 rounded-lg hover:bg-green-600 transition-colors"
                    >
                      {practiceIndex < currentPalace.locations.length - 1 ? 'Next Location' : 'Complete Practice'}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-center">
                <button
                  onClick={() => {
                    setIsPracticing(false);
                    setPracticeIndex(0);
                    setShowAnswer(false);
                  }}
                  className="text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors"
                >
                  Exit Practice
                </button>
              </div>
            </div>
          </div>
        ) : !currentPalace ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Create New Palace */}
            <div className="lg:col-span-2">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8 text-center">
                <Home className="w-16 h-16 text-[var(--primary-color)] mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-2">
                  Create Your Memory Palace
                </h2>
                <p className="text-[var(--secondary-color)] mb-6">
                  Use familiar locations to create powerful memory associations
                </p>
                <button
                  onClick={() => setShowNewPalaceForm(true)}
                  className="bg-[var(--glide-blue)] text-white px-6 py-3 rounded-lg hover:bg-blue-600 transition-colors"
                >
                  Create New Palace
                </button>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Saved Palaces */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Your Palaces
                </h3>
                {palaces.length === 0 ? (
                  <p className="text-[var(--secondary-color)] text-sm">No palaces yet</p>
                ) : (
                  <div className="space-y-3">
                    {palaces.map((palace) => (
                      <div
                        key={palace.id}
                        onClick={() => setCurrentPalace(palace)}
                        className="p-3 bg-[var(--muted)] rounded-lg cursor-pointer hover:bg-[var(--muted)] transition-colors"
                      >
                        <div className="font-medium text-[var(--primary-color)]">
                          {palace.name}
                        </div>
                        <div className="text-xs text-[var(--secondary-color)] mt-1">
                          {palace.locations.length} locations • Practiced {palace.practiceCount} times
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
                    <span>Choose a familiar location (home, school, etc.)</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Create a specific route through the location</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Associate information with specific spots</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Practice walking through your palace</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Palace Details */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-xl font-semibold text-[var(--primary-color)]">
                      {currentPalace.name}
                    </h2>
                    <p className="text-[var(--secondary-color)]">
                      {currentPalace.description}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={startPractice}
                      disabled={currentPalace.locations.length === 0}
                      className="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Practice
                    </button>
                    <button
                      onClick={() => setShowNewLocationForm(true)}
                      className="bg-[var(--glide-blue)] text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors"
                    >
                      Add Location
                    </button>
                    <button
                      onClick={() => setCurrentPalace(null)}
                      className="bg-[var(--muted)]0 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors"
                    >
                      Close
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {currentPalace.locations.length === 0 ? (
                    <div className="text-center py-8">
                      <MapPin className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-3" />
                      <p className="text-[var(--secondary-color)]">
                        No locations added yet. Add your first location to get started.
                      </p>
                    </div>
                  ) : (
                    currentPalace.locations
                      .sort((a, b) => a.order - b.order)
                      .map((location) => (
                        <div key={location.id} className="border border-[var(--border)] rounded-lg p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center mb-2">
                                <div className="w-8 h-8 bg-[var(--glide-blue)] text-white rounded-full flex items-center justify-center text-sm font-bold mr-3">
                                  {location.order}
                                </div>
                                <h3 className="text-lg font-medium text-[var(--primary-color)]">
                                  {location.name}
                                </h3>
                              </div>
                              <p className="text-[var(--secondary-color)] mb-2">
                                {location.description}
                              </p>
                              {location.memoryItem && (
                                <div className="bg-yellow-50 border border-yellow-200 rounded p-2 mb-2">
                                  <span className="text-sm font-medium text-yellow-800">Memory Item: </span>
                                  <span className="text-sm text-yellow-700">{location.memoryItem}</span>
                                </div>
                              )}
                              {location.visualization && (
                                <div className="bg-blue-50 border border-blue-200 rounded p-2">
                                  <span className="text-sm font-medium text-blue-800">Visualization: </span>
                                  <span className="text-sm text-blue-700">{location.visualization}</span>
                                </div>
                              )}
                            </div>
                            <button
                              onClick={() => deleteLocation(location.id)}
                              className="text-red-500 hover:text-red-700 transition-colors ml-4"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Palace Stats
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-[var(--secondary-color)]">Locations:</span>
                    <span className="font-medium">{currentPalace.locations.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--secondary-color)]">Practice Sessions:</span>
                    <span className="font-medium">{currentPalace.practiceCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--secondary-color)]">Last Practiced:</span>
                    <span className="font-medium text-sm">
                      {currentPalace.lastPracticed.toLocaleDateString()}
                    </span>
                  </div>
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
                    <span>Use vivid, unusual imagery</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Follow the same route every time</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Make emotional connections</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Practice regularly</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* New Palace Modal */}
      {showNewPalaceForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[var(--card)] rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
              Create New Memory Palace
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Palace Name
                </label>
                <input
                  type="text"
                  value={newPalace.name}
                  onChange={(e) => setNewPalace({ ...newPalace, name: e.target.value })}
                  placeholder="e.g., My House, School Campus"
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Description
                </label>
                <textarea
                  value={newPalace.description}
                  onChange={(e) => setNewPalace({ ...newPalace, description: e.target.value })}
                  placeholder="Describe this familiar location..."
                  rows={3}
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={createNewPalace}
                  disabled={!newPalace.name.trim()}
                  className="flex-1 bg-[var(--glide-blue)] text-white py-3 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Create Palace
                </button>
                <button
                  onClick={() => {
                    setShowNewPalaceForm(false);
                    setNewPalace({ name: '', description: '' });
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

      {/* New Location Modal */}
      {showNewLocationForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[var(--card)] rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
              Add New Location
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Location Name
                </label>
                <input
                  type="text"
                  value={newLocation.name}
                  onChange={(e) => setNewLocation({ ...newLocation, name: e.target.value })}
                  placeholder="e.g., Front Door, Kitchen Table"
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Description
                </label>
                <input
                  type="text"
                  value={newLocation.description}
                  onChange={(e) => setNewLocation({ ...newLocation, description: e.target.value })}
                  placeholder="Describe this specific spot..."
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Memory Item
                </label>
                <input
                  type="text"
                  value={newLocation.memoryItem}
                  onChange={(e) => setNewLocation({ ...newLocation, memoryItem: e.target.value })}
                  placeholder="What you want to remember here..."
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Visualization
                </label>
                <textarea
                  value={newLocation.visualization}
                  onChange={(e) => setNewLocation({ ...newLocation, visualization: e.target.value })}
                  placeholder="Describe the vivid mental image..."
                  rows={2}
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={addLocation}
                  disabled={!newLocation.name.trim()}
                  className="flex-1 bg-[var(--glide-blue)] text-white py-3 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add Location
                </button>
                <button
                  onClick={() => {
                    setShowNewLocationForm(false);
                    setNewLocation({ name: '', description: '', memoryItem: '', visualization: '' });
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
