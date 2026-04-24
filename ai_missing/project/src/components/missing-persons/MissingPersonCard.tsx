import { useState } from 'react';
import { Calendar, MapPin, User, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { EditMissingPersonModal } from './EditMissingPersonModal';

interface MissingPersonCardProps {
  person: any;
  onUpdate?: () => void;
}

export function MissingPersonCard({ person, onUpdate }: MissingPersonCardProps) {
  const { token } = useAuth();
  const [showEditModal, setShowEditModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const API_BASE_URL = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5001`;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-700';
      case 'found':
        return 'bg-blue-100 text-blue-700';
      case 'expired':
        return 'bg-gray-100 text-gray-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const handleDelete = async () => {
    if (!token || deleting) return;
    const ok = window.confirm(`Delete "${person.name}"? This cannot be undone.`);
    if (!ok) return;

    try {
      setDeleting(true);
      const res = await fetch(`${API_BASE_URL}/api/persons/${person._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to delete person');
      onUpdate?.();
    } catch (err) {
      console.error(err);
      window.alert('Failed to delete missing person');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="bg-white rounded-xl shadow-md overflow-hidden hover:shadow-lg transition">
        <div className="relative h-48 bg-gradient-to-br from-blue-400 to-blue-600">
        {person.photoUrl ? (
          <img
            src={person.photoUrl}
            alt={person.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <User className="w-20 h-20 text-white opacity-50" />
          </div>
        )}
        <span
          className={`absolute top-4 right-4 px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
            person.status
          )}`}
        >
          {person.status.toUpperCase()}
        </span>
        </div>

        <div className="p-6">
          <div className="flex items-start justify-between gap-3 mb-2">
            <h3 className="text-xl font-bold text-gray-800">{person.name}</h3>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowEditModal(true)}
                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                title="Edit"
                aria-label={`Edit ${person.name}`}
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"
                title="Delete"
                aria-label={`Delete ${person.name}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-2 mb-4">
            <div className="flex items-center gap-2 text-gray-600">
              <User className="w-4 h-4" />
              <span className="text-sm">
                {person.age} years • {person.gender}
              </span>
            </div>

          <div className="flex items-center gap-2 text-gray-600">
            <MapPin className="w-4 h-4" />
            <span className="text-sm">{person.category || 'Unknown'}</span>
          </div>

          {person.createdAt && (
            <div className="flex items-center gap-2 text-gray-600">
              <Calendar className="w-4 h-4" />
              <span className="text-sm">Reported: {formatDate(person.createdAt)}</span>
            </div>
          )}
          </div>

          {person.description && (
            <p className="text-sm text-gray-600 mb-4 line-clamp-2">{person.description}</p>
          )}

          {person.clothingInfo && (
            <div className="border-t pt-4">
              <p className="text-xs font-semibold text-gray-700 mb-2">Clothing Info:</p>
              <div className="flex gap-2">
                {person.clothingInfo.upperColor && (
                  <div
                    className="w-6 h-6 rounded-full border-2 border-gray-300"
                    style={{ backgroundColor: person.clothingInfo.upperColor.hex || '#ccc' }}
                    title={person.clothingInfo.upperColor.name}
                  />
                )}
                {person.clothingInfo.lowerColor && (
                  <div
                    className="w-6 h-6 rounded-full border-2 border-gray-300"
                    style={{ backgroundColor: person.clothingInfo.lowerColor.hex || '#ccc' }}
                    title={person.clothingInfo.lowerColor.name}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      {showEditModal && (
        <EditMissingPersonModal
          person={person}
          onClose={() => setShowEditModal(false)}
          onSuccess={() => {
            setShowEditModal(false);
            onUpdate?.();
          }}
        />
      )}
    </>
  );
}
