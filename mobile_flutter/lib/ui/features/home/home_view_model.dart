import 'package:flutter/foundation.dart';
import '../../../data/models/live_stream.dart';
import '../../../data/models/product.dart';
import '../../../data/repositories/demo_catalog.dart';
import '../../../data/repositories/marketplace_repository.dart';

enum ProductSort { newest, lowestPrice, topRated }

class HomeViewModel extends ChangeNotifier {
  HomeViewModel({required MarketplaceRepository repository})
      : _repository = repository;

  final MarketplaceRepository _repository;

  List<Product> _products = [];
  List<Product> _recommendations = [];
  List<LiveStream> _liveStreams = [];

  bool _isLoading = true;
  bool get isLoading => _isLoading;

  bool _isOfflineDemo = false;
  bool get isOfflineDemo => _isOfflineDemo;

  String? _error;
  String? get error => _error;

  String _searchQuery = '';
  String get searchQuery => _searchQuery;

  String _selectedCategory = 'All';
  String get selectedCategory => _selectedCategory;

  String _selectedRegion = 'All';
  String get selectedRegion => _selectedRegion;

  double _maxPrice = 400;
  double get maxPrice => _maxPrice;

  ProductSort _sortBy = ProductSort.newest;
  ProductSort get sortBy => _sortBy;

  List<Product> get recommendations => _recommendations;
  List<LiveStream> get liveStreams => _liveStreams;

  List<Product> get products {
    final copy = List<Product>.from(_products);
    switch (_sortBy) {
      case ProductSort.lowestPrice:
        copy.sort((a, b) => a.pricePesewas.compareTo(b.pricePesewas));
      case ProductSort.topRated:
        copy.sort((a, b) => b.averageRating.compareTo(a.averageRating));
      case ProductSort.newest:
        break;
    }
    return copy;
  }

  int get activeFiltersCount {
    int count = 0;
    if (_selectedCategory != 'All') count++;
    if (_selectedRegion != 'All') count++;
    if (_maxPrice < 400) count++;
    if (_searchQuery.trim().isNotEmpty) count++;
    return count;
  }

  Future<void> loadAll() async {
    await Future.wait([
      loadProducts(),
      loadRecommendations(),
      loadLiveStreams(),
    ]);
  }

  Future<void> loadProducts() async {
    _isLoading = true;
    _error = null;
    notifyListeners();
    try {
      _products = await _repository.fetchProducts(
        search: _searchQuery,
        category: _selectedCategory,
        region: _selectedRegion,
        maxPrice: _maxPrice,
      );
      _isOfflineDemo = false;
    } catch (e) {
      _error = e.toString();
      _isOfflineDemo = true;
      _products = _filterDemoCatalog();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  List<Product> _filterDemoCatalog() {
    return kDemoFallbackProducts.where((p) {
      if (_selectedCategory != 'All' && p.category != _selectedCategory) {
        return false;
      }
      if (_selectedRegion != 'All' &&
          !p.location.toLowerCase().contains(_selectedRegion.toLowerCase())) {
        return false;
      }
      if (_maxPrice < 400 && p.priceGhs > _maxPrice) {
        return false;
      }
      if (_searchQuery.trim().isNotEmpty) {
        final q = _searchQuery.trim().toLowerCase();
        if (!p.name.toLowerCase().contains(q) &&
            !p.category.toLowerCase().contains(q) &&
            !p.location.toLowerCase().contains(q)) {
          return false;
        }
      }
      return true;
    }).toList();
  }

  Future<void> loadRecommendations() async {
    try {
      _recommendations = await _repository.fetchRecommendations(limit: 6);
      notifyListeners();
    } catch (_) {
      _recommendations = kDemoFallbackProducts.take(4).toList();
      notifyListeners();
    }
  }

  Future<void> loadLiveStreams() async {
    try {
      _liveStreams = await _repository.fetchLiveStreams(status: 'LIVE');
      notifyListeners();
    } catch (_) {
      _liveStreams = [];
      notifyListeners();
    }
  }

  void setSearchQuery(String query) {
    _searchQuery = query;
    loadProducts();
  }

  void selectCategory(String category) {
    if (_selectedCategory == category) return;
    _selectedCategory = category;
    loadProducts();
  }

  void selectRegion(String region) {
    if (_selectedRegion == region) return;
    _selectedRegion = region;
    loadProducts();
  }

  void setMaxPrice(double maxPrice) {
    _maxPrice = maxPrice;
    loadProducts();
  }

  void setSort(ProductSort sort) {
    _sortBy = sort;
    notifyListeners();
  }

  void resetFilters() {
    _searchQuery = '';
    _selectedCategory = 'All';
    _selectedRegion = 'All';
    _maxPrice = 400;
    _sortBy = ProductSort.newest;
    loadProducts();
  }
}
