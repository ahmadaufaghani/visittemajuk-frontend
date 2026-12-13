import React, { useState, Fragment, useEffect} from 'react';
import { Edit, Trash2, Plus, X, ChevronDown, ChevronUp, Search, MoveUpRight } from 'lucide-react';
import { useAuth } from '../../../contexts/authContextValue';
import { ClipLoader, PuffLoader } from "react-spinners";
import { createAdditionalInformation, deleteAdditionalInformation, getAdditionalInformation, updateAdditionalInformation } from '../../../services/transportationsApi';
import toast from 'react-hot-toast';
import { useOverlay } from '../../../contexts/OverlayContext';
import { Link } from 'react-router-dom';
import { AdditionalInformation, AdditionalInformationPayload } from '../../../types/transportation';
import { useApiErrorHandler } from '../../../hooks/useApiErrorHandler';
import { ApiError } from '../../../lib/api';
import { showConfirm } from '../../../utils/confirm';
import {
  ADDITIONAL_INFORMATION_DESCRIPTION_MAX_LENGTH,
  ADDITIONAL_INFORMATION_TYPES,
  additionalInformationDescription,
  additionalInformationFieldErrors,
  fieldErrorLists,
  isUnsupportedChoice,
} from '../../../utils/contentFieldLimits';

const AdditionalInformationList: React.FC = () => {
  const [additionalInformation, setAdditionalInformation] = useState<AdditionalInformation[]>([]);
  const [id, setId] = useState<number>(0);
  const [title, setTitle] = useState<string>('');
  const [type, setType] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingForm, setIsLoadingForm] = useState<boolean>(false);
  const user = useAuth();
  const [list, setList] = useState<string[]>([]);
  const [selectedRow, setSelectedRow] = useState<number>(0);
  const [error, setError] = useState<Record<string, string[]>>();
  const overlay = useOverlay();
  const handleApiError = useApiErrorHandler();

  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  const types = [...new Set(additionalInformation.map(item => item.type))];

  const filteredAddInfo = additionalInformation.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchKeyword.toLowerCase());
    const matchesCategory = selectedCategory === '' || item.type === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleResetForm = () => {
    if(id) {
      setId(0);
    }
    setTitle('');
    setType('');
    setDescription('');
    setList([]);
    setError({});
  }
  
  const getAdditionalInformationData = () => {
    setIsLoading(true);
    getAdditionalInformation().then(res => setAdditionalInformation(res))
    .catch(err => handleApiError(err))
    .finally(() => setIsLoading(false));
  }

  // Checks the payload about to be sent, so the message shows before any request.
  const payloadIsValid = (payload: AdditionalInformationPayload): boolean => {
    const fieldErrors = additionalInformationFieldErrors(payload);
    if (Object.keys(fieldErrors).length === 0) return true;

    setError(fieldErrorLists(fieldErrors));
    if (fieldErrors.type) {
      document.getElementById('additional_information_type')?.focus();
    } else if (payload.type === 'paragraph') {
      document.getElementById('additional_information_description')?.focus();
    } else {
      document.querySelector<HTMLInputElement>('[data-additional-information-row]')?.focus();
    }
    return false;
  }

  const addAdditionalInformation = async (): Promise<boolean> => {
    const addInfoBody: AdditionalInformationPayload = {
      title : title,
      type : type,
      description: additionalInformationDescription(type, description, list)
    } 
    if (!payloadIsValid(addInfoBody)) return false;
    setIsLoadingForm(true);
    try {
      await createAdditionalInformation(addInfoBody, user.token as string);
      toast.success("Informasi tambahan berhasil ditambahkan.");
      getAdditionalInformationData();
      handleResetForm();
      setIsLoadingForm(false);
      return true;
    }catch (err) {
      setIsLoadingForm(false);
      if(err instanceof ApiError) {
        setError(err.errors);
      }
      toast.error("Informasi tambahan gagal ditambahkan.")
      return false;
    };
  }

  const updateAdditionalInformationData = async (id: number): Promise<boolean> => {
    const addInfoBody: AdditionalInformationPayload = {
      title : title,
      type : type,
      description: additionalInformationDescription(type, description, list)
    }
    if (!payloadIsValid(addInfoBody)) return false;
    setIsLoadingForm(true);
    try {
      await updateAdditionalInformation(id, addInfoBody, user.token as string);
      toast.success("Informasi tambahan berhasil diperbarui.");
      getAdditionalInformationData();
      handleResetForm();
      setIsLoadingForm(false);
      return true;
    } catch(err) {
      setIsLoadingForm(false);
      if(err instanceof ApiError) {
        setError(err.errors);
      }
      toast.error("Informasi tambahan gagal diperbarui.");
      return false;
    };
  }

  const deleteAdditionalInformationData = async (id: number) => {
    showConfirm({
      title: 'Hapus Kuliner Khas',
      message: 'Apakah Anda yakin ingin menghapus kuliner khas ini?',
      onConfirm: async () => {
        try {
            setIsLoading(true);
            await deleteAdditionalInformation(id, user.token as string);
            toast.success("Informasi tambahan berhasil dihapus.");
            getAdditionalInformationData();
          } catch (err) {
            setIsLoading(false);
            handleApiError(err);
          }
        }
      }
    );
  }

  const handleAddArray = () => {
    setList(prev => [...prev, '']);
  }

  const handleArrayChange = (index: number, value: string) => {
    setList(list.map((item, i) => i === index ? value : item));
  }

  const handleArrayDelete = (index: number) => {
    setList(list.filter((_, i) => i !== index));
  }

  const deleteError = (key: string) => {
    setError(prev => {
      if(!prev) return;

      const {[key]:_, ...newData} = prev;
      return newData;
    });
  }

  useEffect(()=> {
    if(!(overlay.statusDialogForm)) {
      handleResetForm();
    }
  },[overlay.statusDialogForm])

  useEffect(()=>{
    getAdditionalInformationData();
  },[])

  return (
    <>
      {/* Form CRUD */}
      <div className={`bg-white rounded-lg p-6 w-fit h-fit sm:w-[400px] inset-0 m-auto xl:left-[15%] z-10 shadow-lg ${overlay.statusDialogForm && overlay.status ? "fixed" : "hidden"}`}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        let addInfo = false;
        let updateInfo = false;
        if(id) {
          updateInfo = await updateAdditionalInformationData(id); 
        } else {
          addInfo = await addAdditionalInformation();
        }

        if(addInfo || updateInfo) {
          overlay.changeStatusDialogForm(false);
          overlay.changeStatus(false);
        }

      }}>
        <div className="flex flex-col gap-4">
            <div>
              <span className="font-bold text-xl">Data Informasi Tambahan</span>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Judul *
              </label>
              <input
                type="text"
                name="title"
                value={title}
                onChange={(e) => {
                  deleteError("title");
                  setTitle(e.target.value);
                }}
                className={`w-full mb-2 px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent ${error && error["title"] && "border-red-600"}`}
                placeholder="Masukkan judul informasi tambahan"
                required
              />
              <span className="text-sm text-red-600">{error && error["title"] && `*${error["title"]}`.replace("title", "Judul")}</span>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tipe *
              </label>
              <select id="additional_information_type" name="type" value={type} className={`w-full px-4 py-2 mb-2 rounded-md border-2 border-gray-200 focus:border-primary focus:outline-none ${error && error["type"] && "border-red-600"}`} onChange={(e)=>{
                  deleteError("type");
                  setType(e.target.value);
                }} required>
                <option value="">- Pilih Tipe Informasi -</option>
                <option value="paragraph">Paragraf</option>
                <option value="list">Daftar</option>
                {/* Keeps an older stored type visible, so submit shows the field message for it. */}
                {isUnsupportedChoice(type, ADDITIONAL_INFORMATION_TYPES) && (
                  <option value={type}>{type} (tidak tersedia)</option>
                )}
              </select>
              <span className="text-sm text-red-600">{error && error["type"] && `*${error["type"]}`.replace("type", "Tipe")}</span>
            </div>
            { type === "paragraph" || type === ""
                ?
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Deskripsi *
                </label>
                <textarea
                  id="additional_information_description"
                  name="description"
                  maxLength={ADDITIONAL_INFORMATION_DESCRIPTION_MAX_LENGTH}
                  value={description}
                  onChange={(e) => {
                    deleteError("description");
                    setDescription(e.target.value);
                  }}
                  rows={4}
                  className={`w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent ${error && error["description"] && "border-red-600"}`}
                  placeholder="Masukkan deskripsi informasi tambahan"
                  required
                />
                <span className="text-sm text-red-600">{error && error["description"] && `*${error["description"]}`.replace("description", "Deskripsi")}</span>
              </div>
                :
              <div className="flex-1">
                <div className="flex flex-row items-center justify-between">
                  <label className="text-sm font-medium text-gray-700 mb-2">
                    Daftar *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      deleteError("description");
                      handleAddArray();
                    }}
                    className="text-primary hover:text-primary-dark flex items-center text-sm pb-2"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    <span>Tambah</span>
                  </button>
                </div>
                <span className="text-sm text-red-600">{error && error["description"] && `*${error["description"]}`.replace("description", "Deskripsi")}</span>
                <div className="h-[200px] [scrollbar-width:none] overflow-y-scroll">
                  {list && list.map((item, index) => {
                    return (
                      <div key={index+'-list'} className="flex gap-2 mb-3 mt-2">
                        <input
                          key={index+'-list'}
                          type="text"
                          data-additional-information-row
                          value={item}
                          onKeyDown={(e)=>{
                            if(e.key === 'Enter') {
                              e.preventDefault();
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          onChange={(e) => {
                            deleteError("description");
                            handleArrayChange(index, e.target.value);
                          }}
                          className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                          placeholder="Masukkan deskripsi dari informasi"
                          required
                        />
                        <button
                          onClick={(e)=>{
                            e.preventDefault();
                            handleArrayDelete(index);
                          }}
                        >
                          <X className="h-4 w-4 text-red-800" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            }

            <div className="flex justify-end gap-2">
              <button
              type="button"
              disabled={isLoadingForm}
              onClick={() => {
                overlay.changeStatusDialogForm(false);
                overlay.changeStatus(false);
                handleResetForm();
              }}
              className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-md flex gap-2 items-center transition-colors duration-200 w-max"
              >
                Tutup
              </button>
              <button
              type="submit"
              disabled={isLoadingForm}
              className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-md flex gap-2 items-center transition-colors duration-200 w-max"
              >
              {isLoadingForm ?
                  <>
                    <ClipLoader
                      color={"#ffff"}
                      loading={true}
                      size={20}
                      className="mr-2"
                    />
                    <span>Mengunggah...</span>
                  </>
                  :
                  <>
                    {id ? "Edit Informasi": "Tambah Informasi"}
                  </>
                  }
              </button>
            </div>
          </div>
      </form>
      </div>
      <div className="space-y-6 relative">
        {/* Header */}
        <div className="space-y-4 md:flex md:justify-between md:items-center">
          <h1 className="text-2xl font-bold text-gray-800">Manajemen Informasi Tambahan</h1>
          <div className="flex flex-col items-end sm:flex-row sm:items-center sm:justify-end gap-2">
            <Link
              to="/transportasi"
              target="_blank"
              className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-md flex gap-2 items-center transition-colors duration-200 w-max"
            >
              <MoveUpRight className="h-4 w-4" />
              Kunjungi
            </Link>
            <button
              className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-md flex gap-2 items-center transition-colors duration-200 w-max"
              onClick={()=>{
                handleResetForm();
                overlay.changeStatus(true);
                overlay.changeStatusDialogForm(true);
              }}
            >
            <Plus className="h-4 w-4" />
            Tambah Informasi Tambahan
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Cari informasi tambahan..."
                  className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                />
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              </div>
            </div>
            <div className="w-full md:w-48">
              <select
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="">Semua Tipe</option>
                {types.map((type) => (
                  <option key={type} value={type}>
                    {type  === "paragraph" ? "Paragraf" : "Daftar"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Additional Information Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Judul
                  </th>
                  <th className="px-6 py-3 text-xs text-center font-medium text-gray-500 uppercase tracking-wider">
                    Tipe
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                    Deskripsi
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {!isLoading && additionalInformation && additionalInformation.length > 0 && filteredAddInfo.map((item) => (
                <Fragment key={`${item.id}-fragment`}>
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-2 sm:px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">
                        {item.title}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center">
                        <div className="ml-4">
                          <div className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full text-green-800 bg-green-100">
                            {item.type === "paragraph" ? "paragraf" : "daftar"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 hidden sm:table-cell">
                      <div className="flex items-center">
                        <div className="ml-4">
                          
                          {item.type === "paragraph" && 
                            <div className="text-sm text-gray-500 whitespace-pre-line text-justify">
                              {item.description}
                            </div>
                          }

                          {item.type === "list" && 
                            <ul className="text-sm list-disc pl-3 text-gray-500">
                              {item.description.split("\n").map((item,index) => {
                              return (
                                <li key={index}>{item}</li>
                              )
                            })}
                            </ul>
                          }
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right text-sm font-medium">
                      <button
                        onClick={()=>setSelectedRow((prev) => prev === item.id ? 0 : item.id)}
                        className="bg-primary hover:bg-primary-dark text-white p-1 rounded-full transition-colors duration-200 sm:hidden"
                      >
                         {selectedRow === item.id 
                        ? 
                        <ChevronUp className="h-4 w-4" />
                        :
                        <ChevronDown className="h-4 w-4" />
                        }
                      </button>
                      <div className="justify-end space-x-2 hidden sm:flex">
                        <button
                          onClick={()=>{
                            setError({});
                            setId(item.id);
                            setTitle(item.title);
                            setType(item.type);
                            if(item.type === "paragraph") {
                              setDescription(item.description);
                            } else {
                              setList(prev => [...prev, ...item.description.split("\n")]);
                            }
                            overlay.changeStatusDialogForm(true);
                            overlay.changeStatus(true);
                          }}
                          className="text-indigo-600 hover:text-indigo-900 p-1"
                          title="Edit"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            deleteAdditionalInformationData(item.id);
                          }}
                          className="text-red-600 hover:text-red-900 p-1"
                          title="Hapus"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  <tr className={`${selectedRow === item.id ? "" : "hidden"} md:hidden`}>
                    <td colSpan={3} className="p-0">
                      <table className="w-full">
                        <tbody className="divide-y">
                          <tr className="divide-x">
                            <td className="align-top pr-4 font-semibold pl-2 text-sm">Deskripsi</td>
                            <td className="p-1 pl-3">{item.type === 'paragraph' 
                              ? 
                              <div className="text-sm text-gray-500 whitespace-pre-line text-justify">
                                {item.description}
                              </div>
                              :
                              item.description.split("\n").map((val,index) => {
                                return (
                                  <ul key={index} className="text-sm list-disc pl-3 text-gray-500">
                                    <li>{val}</li>
                                  </ul>
                                )
                              })
                              }
                            </td>
                          </tr>
                          <tr className="divide-x">
                            <td className="align-top pr-4 font-semibold pl-2 text-sm">Aksi</td>
                            <td className="px-1 py-2 text-right text-sm font-medium">
                              <div className="flex justify-start space-x-2">
                                <button
                                  onClick={()=>{
                                    setError({});
                                    setId(item.id);
                                    setTitle(item.title);
                                    setType(item.type);
                                    if(item.type === "paragraph") {
                                      setDescription(item.description);
                                    } else {
                                      setList(prev => [...prev, ...item.description.split("\n")]);
                                    }
                                    overlay.changeStatusDialogForm(true);
                                    overlay.changeStatus(true);
                                  }}
                                  className="text-indigo-600 hover:text-indigo-900 p-1"
                                  title="Edit"
                                >
                                  <Edit className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    deleteAdditionalInformationData(item.id);
                                  }}
                                  className="text-red-600 hover:text-red-900 p-1"
                                  title="Hapus"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </td>
                  </tr>
                </Fragment>
                ))
                }
              </tbody>
            </table>
          </div> 

          {isLoading ? <div className=" flex flex-col items-center py-8">
              <PuffLoader
                color={"#4B5563"}
                loading={isLoading}
                size={40}
                className="mb-6"
              />
              <p className="text-gray-500">Memuat data informasi tambahan...</p>
            </div>
            :
            <></>
          }

          {!isLoading && additionalInformation.length === 0 && (
            <div className="text-center py-8">
              <p className="text-gray-500">Tidak ada informasi tambahan yang ditemukan.</p>
            </div>
          )}


        </div>
      </div>
    </>
  );
};

export default AdditionalInformationList;